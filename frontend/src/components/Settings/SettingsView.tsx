import { useEffect, useState } from 'react';
import { Database, Download, History, KeyRound, Printer, Save, Settings as SettingsIcon } from 'lucide-react';
import { api } from '../../api/client';
import type { AuditLogEntry, PosUser, SettingsMap } from '../../types/pos';

interface SettingsViewProps {
  settings: SettingsMap;
  onUpdated: (next: SettingsMap) => void;
}

export function SettingsView({ settings, onUpdated }: SettingsViewProps) {
  const [form, setForm] = useState<SettingsMap>(settings);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [users, setUsers] = useState<PosUser[]>([]);
  const [selectedUserId, setSelectedUserId] = useState<number>(1);
  const [adminPin, setAdminPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [pinMsg, setPinMsg] = useState('');
  const [backupMsg, setBackupMsg] = useState('');
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);

  useEffect(() => {
    api.getUsers().then((list) => {
      setUsers(list);
      if (list.length > 0) setSelectedUserId(list[0].id);
    });
    api.getAuditLogs().then(setAuditLogs).catch(() => {});
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatusMsg('');
    try {
      const updated = await api.updateSettings(form);
      onUpdated(updated);
      setStatusMsg('Configuración guardada correctamente.');
    } finally {
      setSaving(false);
    }
  };

  const handleTestPrint = async () => {
    setStatusMsg('Enviando prueba a impresora...');
    const res = await api.testPrinter();
    setStatusMsg(res.message);
  };

  const handleBackup = async () => {
    setBackupMsg('Generando respaldo...');
    try {
      const res = await api.runBackup();
      setBackupMsg(res.message);
    } catch (err) {
      setBackupMsg(err instanceof Error ? err.message : 'Error al respaldar');
    }
  };

  const handleUpdatePin = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinMsg('');
    try {
      await api.updateUserPin(selectedUserId, adminPin, newPin);
      setAdminPin('');
      setNewPin('');
      setPinMsg('PIN actualizado correctamente.');
    } catch (err) {
      setPinMsg(err instanceof Error ? err.message : 'Error al actualizar PIN');
    }
  };

  return (
    <div className="flex-1 p-6 overflow-y-auto">
      <div className="max-w-2xl space-y-6">
        <div>
          <h2 className="text-2xl font-extrabold text-white flex items-center gap-2.5">
            <SettingsIcon className="w-6 h-6 text-red-500" />
            Configuración del Punto de Venta
          </h2>
          <p className="text-sm text-zinc-400">
            Datos del negocio para tickets e integración con impresora térmica ESC/POS
          </p>
        </div>

        <form
          onSubmit={handleSave}
          className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-zinc-400 mb-1">
                Nombre del Negocio
              </label>
              <input
                type="text"
                value={form.business_name || ''}
                onChange={(e) => setForm({ ...form, business_name: e.target.value })}
                className="w-full px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-xl text-sm text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-400 mb-1">
                Teléfono de Pedidos
              </label>
              <input
                type="text"
                value={form.phone || ''}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-xl text-sm text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-400 mb-1">
                Dirección / Sucursal
              </label>
              <input
                type="text"
                value={form.address || ''}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className="w-full px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-xl text-sm text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-400 mb-1">Slogan</label>
              <input
                type="text"
                value={form.tagline || ''}
                onChange={(e) => setForm({ ...form, tagline: e.target.value })}
                className="w-full px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-xl text-sm text-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-400 mb-1">
              Mensaje al pie del ticket
            </label>
            <input
              type="text"
              value={form.ticket_footer || ''}
              onChange={(e) => setForm({ ...form, ticket_footer: e.target.value })}
              className="w-full px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-xl text-sm text-white"
            />
          </div>

          <div className="pt-4 border-t border-zinc-800 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm text-white">Impresora Térmica de Red (ESC/POS)</h3>
                <p className="text-xs text-zinc-400">
                  Puerto TCP 9100 estándar para tickets de 80mm
                </p>
              </div>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.printer_enabled === 'true'}
                  onChange={(e) =>
                    setForm({ ...form, printer_enabled: e.target.checked ? 'true' : 'false' })
                  }
                  className="w-4 h-4 accent-red-600"
                />
                <span className="text-xs font-semibold text-zinc-200">Activar impresión automática</span>
              </label>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-zinc-400 mb-1">IP de Impresora</label>
                <input
                  type="text"
                  value={form.printer_ip || '192.168.1.100'}
                  onChange={(e) => setForm({ ...form, printer_ip: e.target.value })}
                  className="w-full px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-xl text-sm font-mono-num text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Puerto</label>
                <input
                  type="text"
                  value={form.printer_port || '9100'}
                  onChange={(e) => setForm({ ...form, printer_port: e.target.value })}
                  className="w-full px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-xl text-sm font-mono-num text-white"
                />
              </div>
            </div>
          </div>

          {statusMsg && (
            <p className="text-xs px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-800 text-amber-300">
              {statusMsg}
            </p>
          )}

          <div className="flex gap-3 pt-2">
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold text-sm flex items-center gap-2 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Guardando...' : 'Guardar Cambios'}
            </button>
            <button
              type="button"
              onClick={handleTestPrint}
              className="px-4 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-semibold text-sm flex items-center gap-2 cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              Probar Impresora
            </button>
          </div>
        </form>

        {/* Backups */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-bold text-sm text-white flex items-center gap-2">
                <Database className="w-4 h-4 text-emerald-400" />
                Respaldo Automático de Base de Datos
              </h3>
              <p className="text-xs text-zinc-400 mt-0.5">
                Se genera un respaldo diario automático en <code className="text-zinc-300">backend/backups/</code> (últimos 30 días).
              </p>
            </div>
            <div className="flex flex-wrap gap-2 shrink-0">
              <button
                type="button"
                onClick={handleBackup}
                className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs cursor-pointer"
              >
                Respaldar Ahora
              </button>
              <button
                type="button"
                onClick={() => api.downloadBackup()}
                className="px-3.5 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Descargar .db
              </button>
            </div>
          </div>
          {backupMsg && (
            <p className="text-xs px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-800 text-emerald-300">
              {backupMsg}
            </p>
          )}
        </div>

        {/* Audit Logs */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-sm text-white flex items-center gap-2">
              <History className="w-4 h-4 text-sky-400" />
              Bitácora de Auditoría y Trazabilidad
            </h3>
            <button
              type="button"
              onClick={() => api.getAuditLogs().then(setAuditLogs)}
              className="text-xs text-zinc-400 hover:text-white cursor-pointer"
            >
              Actualizar
            </button>
          </div>
          <div className="max-h-60 overflow-y-auto space-y-1.5 text-xs">
            {auditLogs.length === 0 ? (
              <p className="text-zinc-500">Sin registros aún.</p>
            ) : (
              auditLogs.map((log) => (
                <div
                  key={log.id}
                  className="px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-1"
                >
                  <div>
                    <span className="font-bold text-amber-400 mr-2">{log.action}</span>
                    <span className="text-zinc-200">{log.details}</span>
                  </div>
                  <div className="text-zinc-500 font-mono-num shrink-0">
                    {log.user_name} · {new Date(log.created_at + 'Z').toLocaleString('es-MX')}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* PIN Management */}
        <form
          onSubmit={handleUpdatePin}
          className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 space-y-4"
        >
          <h3 className="font-bold text-sm text-white flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-amber-400" />
            Cambiar PIN de Acceso
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs text-zinc-400 mb-1">Usuario</label>
              <select
                value={selectedUserId}
                onChange={(e) => setSelectedUserId(Number(e.target.value))}
                className="w-full px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-xl text-sm text-white"
              >
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} ({u.role === 'admin' ? 'Admin' : 'Cajero'})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-zinc-400 mb-1">PIN Admin Actual</label>
              <input
                type="password"
                value={adminPin}
                onChange={(e) => setAdminPin(e.target.value)}
                placeholder="****"
                className="w-full px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-xl text-sm text-white"
                required
              />
            </div>
            <div>
              <label className="block text-xs text-zinc-400 mb-1">Nuevo PIN (mín 4)</label>
              <input
                type="password"
                minLength={4}
                value={newPin}
                onChange={(e) => setNewPin(e.target.value)}
                placeholder="****"
                className="w-full px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-xl text-sm text-white"
                required
              />
            </div>
          </div>
          {pinMsg && (
            <p className="text-xs px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-800 text-amber-300">
              {pinMsg}
            </p>
          )}
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white font-bold text-xs cursor-pointer"
          >
            Actualizar PIN
          </button>
        </form>
      </div>
    </div>
  );
}
