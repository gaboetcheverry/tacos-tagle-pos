# Guía Rápida: Desplegar el POS para un Nuevo Cliente

Esta guía permite clonar e instalar el sistema POS en **menos de 15 minutos** para una nueva taquería o restaurante, sin modificar código fuente.

## 1. Requisitos previos del cliente
- Logo cuadrado en formato JPG/PNG (reemplazar `frontend/public/images/logo.jpg`).
- Nombre comercial, eslogan, dirección, teléfono y pie de ticket.
- Menú inicial (nombres, precios, categorías y opcionalmente costo de insumos).
- PIN inicial deseado para **Administrador** y **Cajero**.

## 2. Despliegue en la Nube (Railway — Recomendado 24/7)
1. Haz un fork o duplica el repositorio para el nuevo cliente.
2. Reemplaza `frontend/public/images/logo.jpg` con el logo del cliente (y agrega/reemplaza fotos en `frontend/public/images/` si aplica).
3. En **Railway**:
   - Crea un proyecto desde el nuevo repositorio.
   - Agrega un **Volume** montado en `/data`.
   - Configura las variables de entorno tomando como base `.env.example`:
     - `NODE_ENV=production`
     - `DB_PATH=/data/pos-cliente.db`
     - `SHOW_DEMO_PINS=false` *(importante: mantener en `false` en clientes reales)*
     - `BUSINESS_NAME`, `BUSINESS_TAGLINE`, `BUSINESS_ADDRESS`, `BUSINESS_PHONE`, `TICKET_FOOTER`
     - `INITIAL_ADMIN_PIN` y `INITIAL_CASHIER_PIN`
4. Railway ejecutará automáticamente `npm run build` y levantará el servidor en `/api/health`.

## 3. Despliegue Local (PC en Red Wi-Fi)
1. Copia la carpeta del proyecto en la PC de caja.
2. Copia `.env.example` a `.env` (o define las variables en el sistema / `ecosystem.config.cjs`).
3. Ejecuta `iniciar-pos.bat` o usa PM2 (`pm2 start ecosystem.config.cjs`).
4. Abre `http://localhost:4000` en caja y `http://<IP-LOCAL-PC>:4000` en tablets de cocina/meseros.

## 4. Checklist de Entrega al Cliente
- [ ] Verificar que `SHOW_DEMO_PINS` esté en `false`.
- [ ] Confirmar que el Admin cambió/validó sus PINs en **Configuración**.
- [ ] Abrir turno de caja de prueba, registrar 1 venta rápida y 1 cuenta abierta por mesa.
- [ ] Verificar **Cocina (KDS)** y flujo `Preparando → Listo → Entregado`.
- [ ] Validar impresión de **Ticket**, **Comanda** y **Pre-cuenta** (80 mm / ESC/POS).
- [ ] Capturar **Gasto fijo diario** en **Reportes** y probar exportación **CSV/Excel**.
- [ ] Descargar un respaldo `.db` inicial desde **Configuración**.
