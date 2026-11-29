# Tacos Tagle Al Carbón — Punto de Venta (POS)

Sistema avanzado de punto de venta diseñado para **Taquería Tacos Tagle Al Carbón**.

## Características Principales
- **Punto de Venta (POS):** Catálogo con fotografías reales, búsqueda instantánea, filtros por categoría, modificadores por producto (con todo, sin cebolla, salsas, notas), tipos de orden (Aquí / Para llevar / Domicilio), descuentos, múltiples métodos de pago (Efectivo con denominaciones rápidas, Tarjeta, Transferencia).
- **Monitor de Cocina (KDS):** Comandas en tiempo real con cronómetro por orden y flujo `Preparando` → `Listo` → `Entregado`.
- **Tickets e Impresión:** Vista previa térmica 80mm imprimible desde navegador + soporte nativo ESC/POS por red TCP (puerto 9100).
- **Corte y Control de Caja:** Apertura de turno, entradas y salidas de efectivo, arqueo final con cálculo de diferencia e historial de turnos.
- **Menú e Inventario:** Alta, edición y activación/desactivación instantánea de productos.
- **Reportes del Día:** Venta total, ticket promedio, desglose por método de pago, productos más vendidos y ventas por hora.

## Cómo ejecutar

### Opción 1: Doble clic en `iniciar-pos.bat`
Inicia automáticamente el servidor backend (puerto `4000`) y la interfaz frontend (puerto `5173`).

### Opción 2: Terminal manual
```bash
# Terminal 1 - Backend
cd backend
npm run dev

# Terminal 2 - Frontend
cd frontend
npm run dev
```

Abre tu navegador en `http://localhost:5173`.
