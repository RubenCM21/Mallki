-- The first end-to-end test created the exact fair order under a throwaway buyer.
-- Move only that fixture and preserve its checkout, payment and supplier dispatches.
UPDATE orders AS demo
SET buyer_id='sumaq'
WHERE demo.id=42
  AND EXISTS (
    SELECT 1 FROM accounts
    WHERE id='sumaq' AND email='sumaq@mallki.example' AND role='buyer'
  )
  AND EXISTS (
    SELECT 1 FROM accounts
    WHERE id=demo.buyer_id AND role='buyer' AND name='Rosa Prueba'
      AND business='Pollería de prueba' AND email GLOB 'prueba.[0-9]*@mallki.example'
  )
  AND EXISTS (
    SELECT 1 FROM payments
    WHERE order_id=demo.id AND amount=49060 AND mode='test' AND reference LIKE 'DEMO-42-%'
  )
  AND (SELECT COUNT(*) FROM order_items WHERE order_id=demo.id)=3
  AND (SELECT COUNT(*) FROM order_items WHERE order_id=demo.id AND (
    (offer_id='aceite-qhapaq' AND supplier_id='qhapaq' AND quantity=2 AND unit_price=11800) OR
    (offer_id='arroz-inti' AND supplier_id='inti' AND quantity=1 AND unit_price=19900) OR
    (offer_id='taper-pacha' AND supplier_id='pacha' AND quantity=4 AND unit_price=1390)
  ))=3
  AND NOT EXISTS (SELECT 1 FROM claims WHERE order_id=demo.id)
  AND NOT EXISTS (SELECT 1 FROM ratings WHERE order_id=demo.id)
  AND NOT EXISTS (
    SELECT 1 FROM orders WHERE buyer_id='sumaq' AND checkout_key=demo.checkout_key
  );
