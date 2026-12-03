import { useCallback } from 'react';
import { api } from '../api';
import type { Offer } from '../types';
import { emitir, useAction, useSesion } from './hooks';
import { useNavigate } from 'react-router-dom';

/** Agrega al carrito con el precio y plazo que la persona está viendo. */
export function useAgregar() {
  const { account } = useSesion();
  const navigate = useNavigate();
  const { busy, run } = useAction();
  const agregar = useCallback((offer: Offer, cantidad = 1) => {
    if (!account) { navigate('/acceso'); return; }
    void run(async () => {
      await api('/buyer/cart', { id: offer.id, quantity: cantidad, price: offer.price, delivery_hours: offer.delivery_hours, add: true });
      emitir('carrito');
    }, `Agregado: ${cantidad} × ${offer.product}, ${offer.supplier}`);
  }, [account, navigate, run]);
  return { agregar, busy, puede: !account || account.role === 'buyer' };
}
