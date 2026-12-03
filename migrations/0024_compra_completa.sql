-- Compra completa: flete, entrega, verificación al recibir, pago directo y comisión por saldo.
CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at INTEGER, updated_by TEXT);
INSERT INTO settings(key,value) VALUES('vigencia_dias','7');

ALTER TABLE orders ADD COLUMN address TEXT;
ALTER TABLE orders ADD COLUMN receiver TEXT;
ALTER TABLE orders ADD COLUMN phone TEXT;
ALTER TABLE orders ADD COLUMN window_text TEXT;
ALTER TABLE orders ADD COLUMN payment_method TEXT;
ALTER TABLE orders ADD COLUMN notes TEXT;
ALTER TABLE orders ADD COLUMN mancha_id TEXT;
ALTER TABLE orders ADD COLUMN imported INTEGER NOT NULL DEFAULT 0 CHECK(imported IN (0,1));

ALTER TABLE order_suppliers ADD COLUMN freight INTEGER NOT NULL DEFAULT 0;
ALTER TABLE order_suppliers ADD COLUMN promised_at INTEGER;
ALTER TABLE order_suppliers ADD COLUMN accepted_at INTEGER;
ALTER TABLE order_suppliers ADD COLUMN ready_at INTEGER;
ALTER TABLE order_suppliers ADD COLUMN dispatched_at INTEGER;
ALTER TABLE order_suppliers ADD COLUMN delivered_at INTEGER;
ALTER TABLE order_suppliers ADD COLUMN received_at INTEGER;
ALTER TABLE order_suppliers ADD COLUMN reception TEXT CHECK(reception IN ('conforme','parcial','rechazado'));
ALTER TABLE order_suppliers ADD COLUMN reception_note TEXT;
ALTER TABLE order_suppliers ADD COLUMN auto_conform INTEGER NOT NULL DEFAULT 0;
ALTER TABLE order_suppliers ADD COLUMN lot_mismatch INTEGER NOT NULL DEFAULT 0;
ALTER TABLE order_suppliers ADD COLUMN paid_at INTEGER;
ALTER TABLE order_suppliers ADD COLUMN paid_method TEXT;
ALTER TABLE order_suppliers ADD COLUMN paid_ref TEXT;
ALTER TABLE order_suppliers ADD COLUMN commission INTEGER;
ALTER TABLE order_suppliers ADD COLUMN cancelled_at INTEGER;
ALTER TABLE order_suppliers ADD COLUMN cancel_reason TEXT;

ALTER TABLE order_items ADD COLUMN lot_code TEXT;
ALTER TABLE order_items ADD COLUMN expiry INTEGER;
ALTER TABLE order_items ADD COLUMN accepted_qty INTEGER;
ALTER TABLE order_items ADD COLUMN seen_expiry INTEGER;
ALTER TABLE order_items ADD COLUMN issue TEXT;

ALTER TABLE claims ADD COLUMN reason TEXT;
ALTER TABLE claims ADD COLUMN resolution TEXT;
ALTER TABLE claims ADD COLUMN resolution_note TEXT;
ALTER TABLE claims ADD COLUMN automatic INTEGER NOT NULL DEFAULT 0;

-- Saldo de comisión prepagado por cada proveedor. El dinero de la venta nunca pasa por Mallki.
CREATE TABLE commission_ledger (
  id TEXT PRIMARY KEY,
  supplier_id TEXT NOT NULL REFERENCES suppliers(id),
  kind TEXT NOT NULL CHECK(kind IN ('recarga','cargo','devolucion','ajuste')),
  amount INTEGER NOT NULL,
  order_id INTEGER,
  at INTEGER NOT NULL,
  note TEXT,
  actor TEXT
);
CREATE UNIQUE INDEX ledger_charge ON commission_ledger(order_id,supplier_id) WHERE kind='cargo';
CREATE INDEX ledger_supplier ON commission_ledger(supplier_id,at);

-- Pedidos ya pagados antes de este cambio.
UPDATE order_suppliers SET paid_at=(SELECT paid_at FROM payments p WHERE p.order_id=order_suppliers.order_id),
  paid_method='Pago de prueba'
WHERE EXISTS(SELECT 1 FROM payments p WHERE p.order_id=order_suppliers.order_id);
UPDATE order_items SET accepted_qty=quantity
WHERE EXISTS(SELECT 1 FROM order_suppliers g WHERE g.order_id=order_items.order_id
  AND g.supplier_id=order_items.supplier_id AND g.paid_at IS NOT NULL);
UPDATE order_suppliers SET accepted_at=paid_at, delivered_at=paid_at, received_at=paid_at, reception='conforme', status=3,
  commission=(SELECT (SUM(unit_price*quantity)*250+5000)/10000 FROM order_items i
    WHERE i.order_id=order_suppliers.order_id AND i.supplier_id=order_suppliers.supplier_id)
WHERE paid_at IS NOT NULL;

-- Un pago registrado a nivel de pedido (semillas) cierra todos sus despachos. En la compra normal,
-- el despacho ya figura pagado antes de actualizar el registro del pedido y este disparador no actúa.
CREATE TRIGGER legacy_payment AFTER INSERT ON payments
WHEN NOT EXISTS (SELECT 1 FROM order_suppliers WHERE order_id=NEW.order_id AND paid_at IS NOT NULL) BEGIN
  UPDATE order_items SET accepted_qty=quantity WHERE order_id=NEW.order_id AND accepted_qty IS NULL;
  UPDATE order_suppliers SET status=3, accepted_at=COALESCE(accepted_at,NEW.paid_at),
    delivered_at=COALESCE(delivered_at,NEW.paid_at), received_at=NEW.paid_at, reception='conforme',
    paid_at=NEW.paid_at, paid_method='Pago de prueba',
    commission=(SELECT (SUM(unit_price*quantity)*250+5000)/10000 FROM order_items i
      WHERE i.order_id=order_suppliers.order_id AND i.supplier_id=order_suppliers.supplier_id)
  WHERE order_id=NEW.order_id AND received_at IS NULL;
  INSERT OR IGNORE INTO commission_ledger(id,supplier_id,kind,amount,order_id,at,note)
  SELECT 'cargo:'||order_id||':'||supplier_id,supplier_id,'cargo',-commission,order_id,NEW.paid_at,'Comisión 2.5 %'
  FROM order_suppliers WHERE order_id=NEW.order_id AND commission IS NOT NULL;
END;
CREATE TRIGGER legacy_payment_moved AFTER UPDATE OF paid_at ON payments BEGIN
  UPDATE order_suppliers SET paid_at=NEW.paid_at, accepted_at=NEW.paid_at, delivered_at=NEW.paid_at, received_at=NEW.paid_at
  WHERE order_id=NEW.order_id AND paid_method='Pago de prueba';
END;

-- La confirmación revalida vigencia (configurable), precio, cantidad, pedido mínimo y calcula el flete.
DROP TRIGGER checkout_snapshot;
DROP TRIGGER checkout_product_active;
CREATE TRIGGER checkout_product_active BEFORE INSERT ON orders
WHEN NEW.imported=0 AND EXISTS (
  SELECT 1 FROM cart_items c JOIN offers o ON o.id=c.offer_id JOIN products p ON p.id=o.product_id
  WHERE c.buyer_id=NEW.buyer_id AND p.active=0
) BEGIN
  SELECT RAISE(ABORT,'cart_offer_changed');
END;
CREATE TRIGGER checkout_snapshot AFTER INSERT ON orders WHEN NEW.imported=0 BEGIN
  SELECT CASE WHEN NOT EXISTS (
    SELECT 1 FROM accounts WHERE id=NEW.buyer_id AND cart_version=NEW.cart_version
  ) THEN RAISE(ABORT,'cart_version_changed') END;
  SELECT CASE WHEN NOT EXISTS (
    SELECT 1 FROM cart_items WHERE buyer_id=NEW.buyer_id
  ) THEN RAISE(ABORT,'empty_cart') END;
  SELECT CASE WHEN EXISTS (
    SELECT 1 FROM cart_items c JOIN offers o ON o.id=c.offer_id JOIN suppliers s ON s.id=o.supplier_id
    WHERE c.buyer_id=NEW.buyer_id AND (
      o.enabled=0 OR s.enabled=0 OR o.confirmed_at IS NULL OR
      o.confirmed_at <= NEW.created_at-86400*COALESCE((SELECT CAST(value AS INTEGER) FROM settings WHERE key='vigencia_dias'),7) OR
      o.confirmed_at > NEW.created_at OR o.price <> c.seen_price OR o.delivery_hours <> c.seen_delivery
    )
  ) THEN RAISE(ABORT,'cart_offer_changed') END;
  SELECT CASE WHEN EXISTS (
    SELECT 1 FROM cart_items c JOIN offers o ON o.id=c.offer_id
    WHERE c.buyer_id=NEW.buyer_id AND (c.quantity<o.min_qty OR (o.stock IS NOT NULL AND c.quantity>o.stock))
  ) THEN RAISE(ABORT,'cart_quantity') END;
  SELECT CASE WHEN EXISTS (
    SELECT 1 FROM cart_items c JOIN offers o ON o.id=c.offer_id
    LEFT JOIN supplier_terms t ON t.supplier_id=o.supplier_id
    WHERE c.buyer_id=NEW.buyer_id
    GROUP BY o.supplier_id HAVING SUM(o.price*c.quantity) < COALESCE(MAX(t.min_order),0)
  ) THEN RAISE(ABORT,'cart_min_order') END;

  INSERT INTO order_suppliers(order_id,supplier_id,supplier_name,delivery_hours,freight)
  SELECT NEW.id,s.id,s.name,MAX(o.delivery_hours),
    CASE WHEN MAX(t.free_from) IS NOT NULL AND SUM(o.price*c.quantity)>=MAX(t.free_from) THEN 0
      ELSE COALESCE(MAX(t.freight),0) END
  FROM cart_items c JOIN offers o ON o.id=c.offer_id JOIN suppliers s ON s.id=o.supplier_id
  LEFT JOIN supplier_terms t ON t.supplier_id=s.id
  WHERE c.buyer_id=NEW.buyer_id GROUP BY s.id,s.name;

  INSERT INTO order_items(order_id,supplier_id,offer_id,product_name,pack,eco,unit_price,quantity)
  SELECT NEW.id,o.supplier_id,o.id,p.name,p.pack,p.eco,o.price,c.quantity
  FROM cart_items c JOIN offers o ON o.id=c.offer_id JOIN products p ON p.id=o.product_id
  WHERE c.buyer_id=NEW.buyer_id;

  UPDATE offers SET stock=stock-(SELECT c.quantity FROM cart_items c WHERE c.buyer_id=NEW.buyer_id AND c.offer_id=offers.id)
  WHERE stock IS NOT NULL AND id IN (SELECT offer_id FROM cart_items WHERE buyer_id=NEW.buyer_id);

  DELETE FROM cart_items WHERE buyer_id=NEW.buyer_id;
END;

-- Líneas de transacciones cerradas: entrega recibida, con lo que el comprador aceptó.
CREATE VIEW closed_lines AS
SELECT g.order_id, g.supplier_id, g.received_at AS closed_at, o.buyer_id, i.offer_id, i.product_name,
  i.unit_price, i.accepted_qty AS quantity, i.unit_price*i.accepted_qty AS amount
FROM order_suppliers g
JOIN orders o ON o.id=g.order_id
JOIN order_items i ON i.order_id=g.order_id AND i.supplier_id=g.supplier_id
WHERE g.received_at IS NOT NULL AND g.cancelled_at IS NULL AND COALESCE(i.accepted_qty,0)>0;
