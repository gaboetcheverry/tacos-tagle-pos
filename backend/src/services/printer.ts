import net from 'node:net';
import iconv from 'iconv-lite';

export interface TicketItem {
  name: string;
  qty: number;
  price: number;
  subtotal: number;
  modifiers?: string[];
  notes?: string;
}

export interface TicketData {
  ticketNumber: number;
  orderType: string;
  tableNumber?: string;
  customerName?: string;
  items: TicketItem[];
  subtotal: number;
  discount: number;
  total: number;
  paymentMethod?: string;
  cashReceived?: number;
  changeGiven?: number;
  businessName?: string;
  address?: string;
  phone?: string;
  footer?: string;
}

export interface PrintConfig {
  enabled: boolean;
  ip: string;
  port: number;
}

export interface PrintResult {
  printed: boolean;
  message: string;
}

async function sendToThermalPrinter(payload: Buffer, config: PrintConfig): Promise<PrintResult> {
  if (!config.enabled) {
    return { printed: false, message: 'Impresora térmica desactivada en configuración' };
  }

  return new Promise((resolve) => {
    const client = new net.Socket();
    client.setTimeout(2500);

    client.connect(config.port || 9100, config.ip, () => {
      client.write(payload);
      client.end();
      resolve({ printed: true, message: `Enviado a impresora ${config.ip}:${config.port}` });
    });

    client.on('timeout', () => {
      client.destroy();
      resolve({ printed: false, message: `Tiempo de espera agotado (${config.ip}:${config.port})` });
    });

    client.on('error', (err) => {
      client.destroy();
      resolve({ printed: false, message: `Sin conexión a impresora: ${err.message}` });
    });
  });
}

function createEscPosBuilder() {
  const chunks: Buffer[] = [];
  const init = () => chunks.push(Buffer.from([0x1b, 0x40]));
  const alignCenter = () => chunks.push(Buffer.from([0x1b, 0x61, 0x01]));
  const alignLeft = () => chunks.push(Buffer.from([0x1b, 0x61, 0x00]));
  const pushText = (text: string) => chunks.push(iconv.encode(text, 'cp850'));
  const pushLine = (text = '') => pushText(text + '\n');
  const pushBold = (text: string) => {
    chunks.push(Buffer.from([0x1b, 0x45, 0x01]));
    pushText(text);
    chunks.push(Buffer.from([0x1b, 0x45, 0x00]));
  };
  const pushDoubleSize = (text: string) => {
    chunks.push(Buffer.from([0x1d, 0x21, 0x11]));
    pushText(text);
    chunks.push(Buffer.from([0x1d, 0x21, 0x00]));
  };
  const cut = () => chunks.push(Buffer.from([0x1d, 0x56, 0x42, 0x00]));
  const build = () => Buffer.concat(chunks);

  return { init, alignCenter, alignLeft, pushLine, pushBold, pushDoubleSize, cut, build };
}

export async function printTicket(data: TicketData, config: PrintConfig): Promise<PrintResult> {
  const b = createEscPosBuilder();
  b.init();
  b.alignCenter();
  b.pushBold(`${(data.businessName || 'TACOS TAGLE AL CARBON').toUpperCase()}\n`);
  b.pushLine(data.address || 'Corregidora, Queretaro');
  b.pushLine(`Pedidos: ${data.phone || '5623831166'}`);

  b.alignLeft();
  b.pushLine('--------------------------------');
  b.pushBold(`TICKET #${String(data.ticketNumber).padStart(3, '0')}  [${data.orderType}]\n`);
  if (data.tableNumber) b.pushLine(`Mesa: ${data.tableNumber}`);
  if (data.customerName) b.pushLine(`Cliente: ${data.customerName}`);
  b.pushLine(new Date().toLocaleString('es-MX'));
  b.pushLine('--------------------------------');

  for (const item of data.items) {
    b.pushLine(`${item.qty}x ${item.name}`);
    if (item.modifiers?.length) b.pushLine(`   [${item.modifiers.join(', ')}]`);
    if (item.notes) b.pushLine(`   Nota: ${item.notes}`);
    b.pushLine(`   $${item.subtotal.toFixed(2)}`);
  }

  b.pushLine('--------------------------------');
  if (data.discount > 0) {
    b.pushLine(`Subtotal: $${data.subtotal.toFixed(2)}`);
    b.pushLine(`Descuento: -$${data.discount.toFixed(2)}`);
  }
  b.pushBold(`TOTAL: $${data.total.toFixed(2)}\n`);
  b.pushLine(`Pago: ${data.paymentMethod || 'Efectivo'}`);
  if (data.paymentMethod === 'Efectivo' && data.cashReceived) {
    b.pushLine(`Recibido: $${data.cashReceived.toFixed(2)}`);
    b.pushLine(`Cambio: $${(data.changeGiven || 0).toFixed(2)}`);
  }
  b.pushLine('--------------------------------');
  b.alignCenter();
  b.pushLine(data.footer || 'Gracias por su compra!');
  b.pushLine('\n\n\n');
  b.cut();

  return sendToThermalPrinter(b.build(), config);
}

export async function printKitchenComanda(data: TicketData, config: PrintConfig): Promise<PrintResult> {
  const b = createEscPosBuilder();
  b.init();
  b.alignCenter();
  b.pushDoubleSize('COMANDA COCINA\n');
  b.pushBold(`#${String(data.ticketNumber).padStart(3, '0')} - ${data.orderType.toUpperCase()}\n`);
  if (data.tableNumber) b.pushDoubleSize(`MESA ${data.tableNumber}\n`);
  if (data.customerName) b.pushLine(`Cliente: ${data.customerName}`);
  b.pushLine(new Date().toLocaleTimeString('es-MX'));
  b.alignLeft();
  b.pushLine('================================');

  for (const item of data.items) {
    b.pushBold(`${item.qty}x ${item.name}\n`);
    if (item.modifiers?.length) b.pushLine(`   >> ${item.modifiers.join(', ')}`);
    if (item.notes) b.pushLine(`   ** NOTA: ${item.notes}`);
    b.pushLine('--------------------------------');
  }

  b.pushLine('\n\n\n');
  b.cut();

  return sendToThermalPrinter(b.build(), config);
}

export async function printPreBill(data: TicketData, config: PrintConfig): Promise<PrintResult> {
  const b = createEscPosBuilder();
  b.init();
  b.alignCenter();
  b.pushBold(`${(data.businessName || 'TACOS TAGLE AL CARBON').toUpperCase()}\n`);
  b.pushBold('*** RECIBO DE CUENTA ***\n');
  b.pushLine(data.address || 'Corregidora, Queretaro');
  b.alignLeft();
  b.pushLine('--------------------------------');
  b.pushLine(`Orden: ${data.orderType}`);
  if (data.tableNumber) b.pushLine(`Mesa: ${data.tableNumber}`);
  if (data.customerName) b.pushLine(`Cliente: ${data.customerName}`);
  b.pushLine(new Date().toLocaleString('es-MX'));
  b.pushLine('--------------------------------');

  for (const item of data.items) {
    b.pushLine(`${item.qty}x ${item.name}  $${item.subtotal.toFixed(2)}`);
  }

  b.pushLine('--------------------------------');
  if (data.discount > 0) {
    b.pushLine(`Subtotal: $${data.subtotal.toFixed(2)}`);
    b.pushLine(`Descuento: -$${data.discount.toFixed(2)}`);
  }
  b.pushBold(`TOTAL A PAGAR: $${data.total.toFixed(2)}\n`);
  b.pushLine('--------------------------------');
  b.alignCenter();
  b.pushLine('Este documento no es comprobante fiscal');
  b.pushLine('Gracias por su preferencia');
  b.pushLine('\n\n\n');
  b.cut();

  return sendToThermalPrinter(b.build(), config);
}
