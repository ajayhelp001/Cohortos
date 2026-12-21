import { useEffect, useState } from 'react';
import { CreditCard, LoaderCircle, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../shared/request';
import { Notice } from '../shared/feedback';
import { primary, subtle } from '../students/admission-fields';
import { type Installment, due, money } from './installment';

type Order = { id: string; order: string } & (
  | { gateway: 'Cashfree'; session: string }
  | { gateway: 'Razorpay'; key: string; paise: number }
);
type SDK = Window & {
  Cashfree?: (options: { mode: 'sandbox' }) => {
    checkout(options: { paymentSessionId: string; redirectTarget: '_modal' }): Promise<{error?: unknown}>;
  };
  Razorpay?: new (options: Record<string,unknown>) => { open(): void };
};

const scripts = new Map<string, Promise<void>>();
async function loadCheckout(gateway: string) {
  const src = gateway === 'Cashfree'
    ? 'https://sdk.cashfree.com/js/v3/cashfree.js'
    : 'https://checkout.razorpay.com/v1/checkout.js';
  if (!scripts.has(src)) {
    scripts.set(src, new Promise<void>((resolve, reject) => {
      const script = document.createElement('script');
      script.src = src;
      script.onload = () => resolve();
      script.onerror = () => {
        scripts.delete(src);
        reject(Error('Checkout could not load. Check your connection.'));
      };
      document.head.appendChild(script);
    }));
  }
  await scripts.get(src);
}

async function openCheckout(order: Order) {
  const sdk = window as SDK;
  if (order.gateway === 'Cashfree' && sdk.Cashfree) {
    const result = await sdk.Cashfree({mode:'sandbox'}).checkout({
      paymentSessionId: order.session, redirectTarget: '_modal',
    });
    if (result?.error) throw Error('Test checkout was interrupted.');
  } else if (order.gateway === 'Razorpay' && sdk.Razorpay) {
    await new Promise<void>((resolve) => {
      new sdk.Razorpay!({
        key: order.key, order_id: order.order, amount: order.paise, currency: 'INR',
        description: 'Test installment · Sandbox', handler: () => resolve(),
        modal: { ondismiss: () => resolve() },
      }).open();
    });
  } else throw Error('Checkout unavailable. Please retry.');
}

export function SandboxCheckout({ fee, gateway }: { fee: Installment; gateway: string }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [id, setId] = useState('');
  useEffect(() => {
    let active = true;
    api<{id:string;status:string}[]>('tuition/sandbox/pending/' + fee.id)
      .then(orders => {
        if (!active) return;
        const pending = orders.find(o => o.status === 'PENDING');
        if (pending) {
          setId(pending.id);
          setMessage('An earlier test checkout is pending. Check its status before retrying.');
        }
      })
      .catch(() => {
        if (active) setError('Unable to recover earlier checkout status. Refresh before retrying.');
      });
    return () => { active = false; };
  }, [fee.id]);
  async function run(checkOnly: boolean) {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      let current = id;
      if (!checkOnly) {
        // Load the SDK before reserving an order. The baseline CSP blocks third-party
        // checkout scripts until the provider has an approved, scoped policy.
        await loadCheckout(gateway);
        const order = await api<Order>('tuition/sandbox/orders', 'POST', {
          installmentId: fee.id, version: fee.version, paise: due(fee),
        });
        current = order.id;
        setId(current);
        await openCheckout(order);
      }
      const {status} = await api<{status:string}>('tuition/sandbox/orders/' + current);
      if (status === 'VERIFIED') {
        setMessage('Test payment verified. Your actual balance is unchanged.');
        toast.success('Sandbox payment verified');
        setId('');
      } else if (status === 'REVIEW') {
        setMessage('Installment changed. Ask your institute to review the test payment.');
        setId('');
      } else setMessage('No verified payment yet. Check again after the gateway responds.');
    } catch (e) {
      setError((e as Error).message);
      toast.error('Unable to finish test checkout');
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-2 rounded-xl bg-slate-50 p-3">
      <p className="text-xs text-slate-600">{gateway} sandbox · Test only. No actual fees will be paid.</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={primary} disabled={busy} onClick={() => run(false)}>
          {busy ? <LoaderCircle size={16} className="motion-safe:animate-spin" /> : <CreditCard size={16} />}
          Test payment {money(due(fee))}
        </button>
        {id && <button type="button" className={subtle} disabled={busy} onClick={() => run(true)}>
          <RefreshCw size={15} className="mr-2 inline" />Check status
        </button>}
      </div>
      <p role="status" className="text-xs empty:hidden">{message}</p>
      {error && <Notice>{error}</Notice>}
    </div>
  );
}
