ALTER TABLE products ADD COLUMN active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1));
ALTER TABLE products ADD COLUMN updated_at INTEGER;
ALTER TABLE products ADD COLUMN updated_by TEXT REFERENCES accounts(id);
CREATE TRIGGER checkout_product_active BEFORE INSERT ON orders
WHEN EXISTS (
  SELECT 1 FROM cart_items c JOIN offers o ON o.id=c.offer_id JOIN products p ON p.id=o.product_id
  WHERE c.buyer_id=NEW.buyer_id AND p.active=0
) BEGIN
  SELECT RAISE(ABORT,'cart_offer_changed');
END;
