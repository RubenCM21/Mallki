ALTER TABLE claims ADD COLUMN amount INTEGER CHECK(amount>=0);
ALTER TABLE claims ADD COLUMN owner TEXT NOT NULL DEFAULT 'U1';
ALTER TABLE claims ADD COLUMN escalated_at INTEGER;
ALTER TABLE claims ADD COLUMN compensation INTEGER CHECK(compensation>=0);
ALTER TABLE order_suppliers ADD COLUMN payout_held INTEGER NOT NULL DEFAULT 0 CHECK(payout_held IN (0,1));
UPDATE order_suppliers SET payout_held=1 WHERE EXISTS (
  SELECT 1 FROM claims c WHERE c.order_id=order_suppliers.order_id
    AND c.supplier_id=order_suppliers.supplier_id AND c.closed_at IS NULL
);
CREATE TRIGGER claim_hold AFTER INSERT ON claims WHEN NEW.closed_at IS NULL BEGIN
  UPDATE order_suppliers SET payout_held=1 WHERE order_id=NEW.order_id AND supplier_id=NEW.supplier_id;
END;
CREATE TRIGGER claim_release AFTER UPDATE OF closed_at ON claims
WHEN OLD.closed_at IS NULL AND NEW.closed_at IS NOT NULL BEGIN
  UPDATE order_suppliers SET payout_held=0 WHERE order_id=NEW.order_id AND supplier_id=NEW.supplier_id;
END;
