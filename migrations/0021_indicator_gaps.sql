UPDATE indicators SET gap='B1'     WHERE n=1;
UPDATE indicators SET gap='B2, B4' WHERE n=6;
UPDATE indicators SET gap='B4'     WHERE n IN (7,8);
UPDATE indicators SET gap='B6'     WHERE n=11;
UPDATE indicators SET gap='B8'     WHERE n IN (12,13,14);
UPDATE indicators SET gap='B5'     WHERE n=15;

UPDATE indicators SET name='GMV (valor de las transacciones cerradas)' WHERE n=9;
UPDATE indicators SET name='Churn (pérdida de compradores)' WHERE n=10;
