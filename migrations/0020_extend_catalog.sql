-- Preserve the existing IDs and references while removing the original 24-product limit.
PRAGMA defer_foreign_keys=ON;

CREATE TABLE products_new (
  id INTEGER PRIMARY KEY CHECK(id>=1),
  name TEXT NOT NULL,
  pack TEXT NOT NULL,
  category TEXT NOT NULL CHECK(category IN ('abarrotes','envases')),
  eco INTEGER NOT NULL CHECK(eco IN (0,1)),
  active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1)),
  updated_at INTEGER,
  updated_by TEXT REFERENCES accounts(id),
  anchor INTEGER NOT NULL DEFAULT 1 CHECK(anchor IN (0,1))
);
INSERT INTO products_new(id,name,pack,category,eco,active,updated_at,updated_by)
SELECT id,name,pack,category,eco,active,updated_at,updated_by FROM products;

DROP TRIGGER checkout_snapshot;
DROP TRIGGER checkout_product_active;
DROP TABLE products;
ALTER TABLE products_new RENAME TO products;

CREATE TRIGGER checkout_snapshot AFTER INSERT ON orders BEGIN
  SELECT CASE WHEN NOT EXISTS (
    SELECT 1 FROM accounts WHERE id=NEW.buyer_id AND cart_version=NEW.cart_version
  ) THEN RAISE(ABORT,'cart_version_changed') END;
  SELECT CASE WHEN NOT EXISTS (
    SELECT 1 FROM cart_items WHERE buyer_id=NEW.buyer_id
  ) THEN RAISE(ABORT,'empty_cart') END;
  SELECT CASE WHEN EXISTS (
    SELECT 1 FROM cart_items c
    JOIN offers o ON o.id=c.offer_id JOIN suppliers s ON s.id=o.supplier_id
    WHERE c.buyer_id=NEW.buyer_id AND (
      o.enabled=0 OR s.enabled=0 OR o.confirmed_at IS NULL OR
      o.confirmed_at <= NEW.created_at-604800 OR o.confirmed_at > NEW.created_at OR
      o.price <> c.seen_price OR o.delivery_hours <> c.seen_delivery
    )
  ) THEN RAISE(ABORT,'cart_offer_changed') END;

  INSERT INTO order_suppliers(order_id,supplier_id,supplier_name,delivery_hours)
  SELECT NEW.id,s.id,s.name,MAX(o.delivery_hours)
  FROM cart_items c JOIN offers o ON o.id=c.offer_id JOIN suppliers s ON s.id=o.supplier_id
  WHERE c.buyer_id=NEW.buyer_id GROUP BY s.id,s.name;

  INSERT INTO order_items(order_id,supplier_id,offer_id,product_name,pack,eco,unit_price,quantity)
  SELECT NEW.id,o.supplier_id,o.id,p.name,p.pack,p.eco,o.price,c.quantity
  FROM cart_items c JOIN offers o ON o.id=c.offer_id JOIN products p ON p.id=o.product_id
  WHERE c.buyer_id=NEW.buyer_id;

  DELETE FROM cart_items WHERE buyer_id=NEW.buyer_id;
END;

CREATE TRIGGER checkout_product_active BEFORE INSERT ON orders
WHEN EXISTS (
  SELECT 1 FROM cart_items c JOIN offers o ON o.id=c.offer_id JOIN products p ON p.id=o.product_id
  WHERE c.buyer_id=NEW.buyer_id AND p.active=0
) BEGIN
  SELECT RAISE(ABORT,'cart_offer_changed');
END;

-- Rebuilding the parent leaves SQLite's deferred counter set even after the parent is restored.
-- Verify both referencing tables before clearing that counter.
CREATE TABLE products_migration_check (
  invalid_count INTEGER NOT NULL CHECK(invalid_count=0)
);
INSERT INTO products_migration_check(invalid_count)
SELECT
  (SELECT COUNT(*) FROM offers o LEFT JOIN products p ON p.id=o.product_id WHERE p.id IS NULL) +
  (SELECT COUNT(*) FROM campaigns c LEFT JOIN products p ON p.id=c.product_id WHERE p.id IS NULL);
DROP TABLE products_migration_check;
PRAGMA defer_foreign_keys=OFF;
