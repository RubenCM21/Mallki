import { addAlert, concentrations, q } from './pilot.mjs';
import { all, DAY } from './store.mjs';
import { OFERTAS_RECONFIRMABLES } from '../src/shared/ofertas.ts';

export async function seedHarinas(db, now) {
  const offers = await all(q(db,`SELECT id,supplier_id FROM offers WHERE product_id=4
    AND supplier_id IN ('qhapaq','inti','wayna') ORDER BY supplier_id`));
  if (offers.length !== 3) throw new Error('Se requieren las tres ofertas de harina de la semilla base.');
  const offsetDays = [59,54,48,42,36,31,28,24,18,12,6,1];
  // The reserved fixture accounts and checkout keys can never match an ordinary signup or checkout.
  const impossibleHash = `${'0'.repeat(32)}:${'0'.repeat(64)}`;
  const statements = [q(db,`UPDATE offers SET confirmed_at=?,enabled=1
    WHERE id IN (${OFERTAS_RECONFIRMABLES.map(()=>'?').join(',')})
      AND supplier_id IN (SELECT id FROM suppliers WHERE enabled=1)
      AND product_id IN (SELECT id FROM products WHERE active=1)`,now,...OFERTAS_RECONFIRMABLES)];
  for (const [i, daysAgo] of offsetDays.entries()) {
    const buyer = `harinas-buyer-${i%6+1}`;
    const key = `simulado-harinas-${i+1}`;
    const time = now-daysAgo*DAY;
    const offer = offers[i<2 ? i : 1];
    statements.push(
      q(db,`INSERT INTO accounts(id,email,name,business,role,password_hash,created_at,business_category)
        VALUES(?,?,?,'Panadería de demostración','buyer',?,?,'panaderia')
        ON CONFLICT(id) DO UPDATE SET created_at=MIN(created_at,excluded.created_at)`,
        buyer,`${buyer}@mallki.example`,`Comprador simulado ${i%6+1}`,impossibleHash,now-offsetDays[i%6]*DAY-4*DAY),
      q(db,'UPDATE offers SET confirmed_at=?,enabled=1 WHERE id=?',time,offer.id),
      // Pedidos históricos de demostración: entran como importados (no pasan por el carrito).
      q(db,`INSERT INTO orders(buyer_id,created_at,checkout_key,cart_version,imported)
        SELECT id,?,?,cart_version,1 FROM accounts WHERE id=? AND NOT EXISTS(
          SELECT 1 FROM orders WHERE buyer_id=? AND checkout_key=?)`,time,key,buyer,buyer,key),
      q(db,'UPDATE orders SET created_at=? WHERE buyer_id=? AND checkout_key=?',time,buyer,key),
      q(db,`INSERT OR IGNORE INTO order_suppliers(order_id,supplier_id,supplier_name,delivery_hours)
        SELECT w.id,s.id,s.name,o.delivery_hours FROM orders w JOIN offers o ON o.id=? JOIN suppliers s ON s.id=o.supplier_id
        WHERE w.buyer_id=? AND w.checkout_key=?`,offer.id,buyer,key),
      q(db,`INSERT OR IGNORE INTO order_items(order_id,supplier_id,offer_id,product_name,pack,eco,unit_price,quantity)
        SELECT w.id,o.supplier_id,o.id,p.name,p.pack,p.eco,o.price,2 FROM orders w JOIN offers o ON o.id=?
        JOIN products p ON p.id=o.product_id WHERE w.buyer_id=? AND w.checkout_key=?`,offer.id,buyer,key),
      q(db,`INSERT INTO payments(order_id,amount,paid_at,reference)
        SELECT o.id,SUM(i.unit_price*i.quantity),?,? FROM orders o JOIN order_items i ON i.order_id=o.id
        WHERE o.buyer_id=? AND o.checkout_key=? GROUP BY o.id
        ON CONFLICT(order_id) DO UPDATE SET paid_at=excluded.paid_at`,time,key,buyer,key),
    );
  }
  for (const offer of offers) statements.push(q(db,'UPDATE offers SET confirmed_at=?,enabled=1 WHERE id=?',
    now-(offer.supplier_id==='wayna'?8:0)*DAY,offer.id));
  await db.batch(statements);
  const shares = await concentrations(db,now);
  const leader = shares.find(row=>row.category==='abarrotes');
  if (leader?.share>=30) {
    await db.batch([
      q(db,"DELETE FROM alerts WHERE fingerprint='demo-harinas'"),
      addAlert(db,2,`Simulado. ${leader.name} concentra ${leader.share.toFixed(1)} % de las ventas de abarrotes.`,now,'demo-harinas'),
    ]);
  }
  return { ok:true, orders:offsetDays.length };
}
