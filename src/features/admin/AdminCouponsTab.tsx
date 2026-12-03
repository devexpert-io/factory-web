import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Plus, Power, Tag } from 'lucide-react';
import {
  api,
  getReadableErrorMessage,
  type Coupon,
  type DiscountType,
} from '../../api';
import {
  formatCentsEs,
  formatDateEs,
  normalizeCouponCode,
  parseEurosInputToCents,
} from '../../domain';
import {
  EmptyState,
  ErrorBanner,
  LoadingState,
  Modal,
  Money,
  StatusBadge,
  useToast,
} from '../../components';

export function AdminCouponsTab() {
  const { showToast } = useToast();

  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  // Create modal
  const [createOpen, setCreateOpen] = useState(false);
  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');
  const [discountType, setDiscountType] = useState<DiscountType>('percentage');
  const [discountValueInput, setDiscountValueInput] = useState('15');
  const [minOrderEuros, setMinOrderEuros] = useState('0,00');
  const [maxUsesInput, setMaxUsesInput] = useState('50');
  const [expiresAtDate, setExpiresAtDate] = useState('2027-12-31');
  const [active, setActive] = useState(true);
  const [creating, setCreating] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const loadCoupons = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.listCoupons();
      setCoupons(response.items);
    } catch (err) {
      setError(getReadableErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCoupons();
  }, [loadCoupons]);

  async function handleToggleActive(coupon: Coupon) {
    setTogglingId(coupon.id);
    try {
      const updated = await api.updateCoupon(coupon.id, { active: !coupon.active });
      setCoupons((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
      showToast(
        updated.active
          ? `Cupón ${updated.code} activado.`
          : `Cupón ${updated.code} desactivado.`,
        'info',
      );
    } catch (err) {
      showToast(getReadableErrorMessage(err), 'error');
    } finally {
      setTogglingId(null);
    }
  }

  async function handleCreateCoupon(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    const normalizedCode = normalizeCouponCode(code);
    if (normalizedCode.length < 3) {
      setFormError('El código debe tener al menos 3 caracteres.');
      return;
    }

    let discountValue: number;
    if (discountType === 'percentage') {
      const pct = Number.parseInt(discountValueInput, 10);
      if (!Number.isSafeInteger(pct) || pct < 1 || pct > 100) {
        setFormError('El porcentaje de descuento debe ser un entero entre 1 y 100.');
        return;
      }
      discountValue = pct;
    } else {
      const fixedCents = parseEurosInputToCents(discountValueInput);
      if (fixedCents === null || fixedCents <= 0) {
        setFormError('Introduce un descuento fijo positivo en euros (ej. 50,00).');
        return;
      }
      discountValue = fixedCents;
    }

    const minOrderCents = parseEurosInputToCents(minOrderEuros);
    if (minOrderCents === null) {
      setFormError('El importe mínimo de pedido no es válido.');
      return;
    }

    let maxUses: number | null = null;
    if (maxUsesInput.trim()) {
      const parsed = Number.parseInt(maxUsesInput, 10);
      if (!Number.isSafeInteger(parsed) || parsed < 1) {
        setFormError('El límite de usos debe ser un entero mayor o igual a 1.');
        return;
      }
      maxUses = parsed;
    }

    const expiresAt = expiresAtDate ? `${expiresAtDate}T23:59:59Z` : null;

    setCreating(true);
    try {
      const created = await api.createCoupon({
        code: normalizedCode,
        description: description.trim(),
        discount_type: discountType,
        discount_value: discountValue,
        min_order_cents: minOrderCents,
        max_uses: maxUses,
        active,
        expires_at: expiresAt,
      });
      setCoupons((prev) => [created, ...prev]);
      showToast(`Cupón ${created.code} creado correctamente.`, 'success');
      setCreateOpen(false);
      setCode('');
      setDescription('');
    } catch (err) {
      setFormError(getReadableErrorMessage(err));
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-[14px] text-[#475569]">
          Administra los códigos promocionales de porcentaje o importe fijo en céntimos.
        </p>
        <button
          type="button"
          onClick={() => {
            setFormError(null);
            setCreateOpen(true);
          }}
          className="fc-btn-primary"
        >
          <Plus className="h-4 w-4" />
          Nuevo cupón
        </button>
      </div>

      {error && <ErrorBanner message={error} onRetry={() => void loadCoupons()} />}

      {loading ? (
        <LoadingState label="Cargando cupones..." />
      ) : coupons.length === 0 ? (
        <EmptyState
          icon={<Tag className="h-6 w-6" />}
          title="No hay cupones configurados"
          description="Crea cupones promocionales para campañas, comunidad o descuentos de bienvenida."
        />
      ) : (
        <div className="fc-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-[13px]">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F1F5F9] text-[12px] font-semibold uppercase tracking-wider text-[#475569]">
                  <th className="px-4 py-3">Código</th>
                  <th className="px-4 py-3">Descuento</th>
                  <th className="px-4 py-3 text-right">Mín. pedido</th>
                  <th className="px-4 py-3 text-right">Usos</th>
                  <th className="px-4 py-3">Caducidad</th>
                  <th className="px-4 py-3">Estado</th>
                  <th className="px-4 py-3 text-right">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {coupons.map((coupon) => (
                  <tr key={coupon.id} className="hover:bg-[#F8FAFC]">
                    <td className="px-4 py-3.5 align-top">
                      <span className="font-mono-code font-bold text-[#0F172A]">
                        {coupon.code}
                      </span>
                      <p className="mt-0.5 text-[12px] text-[#64748B]">{coupon.description}</p>
                    </td>
                    <td className="px-4 py-3.5 align-top font-mono-code font-semibold text-[#15803D]">
                      {coupon.discount_type === 'percentage'
                        ? `${coupon.discount_value}%`
                        : formatCentsEs(coupon.discount_value)}
                    </td>
                    <td className="px-4 py-3.5 text-right align-top">
                      <Money cents={coupon.min_order_cents} mono />
                    </td>
                    <td className="px-4 py-3.5 text-right align-top font-mono-code text-[#334155]">
                      {coupon.current_uses} / {coupon.max_uses ?? '∞'}
                    </td>
                    <td className="px-4 py-3.5 align-top text-[#475569]">
                      {coupon.expires_at ? formatDateEs(coupon.expires_at) : 'Sin caducidad'}
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      {coupon.active ? (
                        <StatusBadge label="Activo" tone="success" />
                      ) : (
                        <StatusBadge label="Inactivo" tone="neutral" />
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-right align-top">
                      <button
                        type="button"
                        disabled={togglingId === coupon.id}
                        onClick={() => void handleToggleActive(coupon)}
                        className="fc-btn-secondary !px-2.5 !py-1.5 text-[12px]"
                      >
                        <Power className="h-3.5 w-3.5" />
                        {coupon.active ? 'Desactivar' : 'Activar'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Crear nuevo cupón"
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={(e) => void handleCreateCoupon(e)} className="space-y-4">
          {formError && <ErrorBanner message={formError} />}

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[13px] font-medium text-[#0F172A]">Código</label>
              <input
                type="text"
                required
                minLength={3}
                maxLength={40}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="PRIMAVERA15"
                className="fc-input font-mono-code uppercase"
              />
            </div>

            <div>
              <label className="mb-1 block text-[13px] font-medium text-[#0F172A]">Tipo</label>
              <select
                value={discountType}
                onChange={(e) => {
                  const next = e.target.value as DiscountType;
                  setDiscountType(next);
                  setDiscountValueInput(next === 'percentage' ? '15' : '50,00');
                }}
                className="fc-input"
              >
                <option value="percentage">Porcentaje (%)</option>
                <option value="fixed_cents">Importe fijo (EUR)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-[13px] font-medium text-[#0F172A]">
              Descripción
            </label>
            <input
              type="text"
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Descuento de primavera del 15 %"
              className="fc-input"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-[13px] font-medium text-[#0F172A]">
                {discountType === 'percentage' ? 'Porcentaje (1–100)' : 'Importe (EUR)'}
              </label>
              <input
                type="text"
                required
                value={discountValueInput}
                onChange={(e) => setDiscountValueInput(e.target.value)}
                className="fc-input font-mono-code"
              />
            </div>

            <div>
              <label className="mb-1 block text-[13px] font-medium text-[#0F172A]">
                Pedido mínimo (EUR)
              </label>
              <input
                type="text"
                required
                value={minOrderEuros}
                onChange={(e) => setMinOrderEuros(e.target.value)}
                className="fc-input font-mono-code"
              />
            </div>

            <div>
              <label className="mb-1 block text-[13px] font-medium text-[#0F172A]">
                Usos máximos
              </label>
              <input
                type="number"
                min={1}
                value={maxUsesInput}
                onChange={(e) => setMaxUsesInput(e.target.value)}
                placeholder="Sin límite"
                className="fc-input font-mono-code"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 items-center">
            <div>
              <label className="mb-1 block text-[13px] font-medium text-[#0F172A]">
                Fecha de caducidad (opcional)
              </label>
              <input
                type="date"
                value={expiresAtDate}
                onChange={(e) => setExpiresAtDate(e.target.value)}
                className="fc-input"
              />
            </div>

            <label className="mt-5 inline-flex items-center gap-2 text-[13px] font-medium text-[#0F172A] cursor-pointer">
              <input
                type="checkbox"
                checked={active}
                onChange={(e) => setActive(e.target.checked)}
                className="h-4 w-4 accent-[#2563EB]"
              />
              Cupón activo desde su creación
            </label>
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="fc-btn-secondary"
            >
              Cancelar
            </button>
            <button type="submit" disabled={creating} className="fc-btn-primary">
              {creating ? 'Creando...' : 'Crear cupón'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
