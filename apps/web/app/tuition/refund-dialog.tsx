import { useState } from 'react';
import { toast } from 'sonner';
import { Modal } from '../students/modal';
import { Field } from '../shared/field';
import { Notice } from '../shared/feedback';
import { api } from '../shared/request';
import { money, type Payment, type Refund } from './installment';

export function RefundDialog({payment,refund,action,close,reload}:{
  payment:Payment;refund?:Refund;action:'request'|'complete'|'cancel';close:()=>void;reload:()=>void;
}){
  const [busy,setBusy]=useState(false),[error,setError]=useState('');
  const available=payment.paise-(payment.refunds??[]).filter(r=>r.status!=='CANCELLED').reduce((n,r)=>n+r.paise,0);
  return <Modal title={action==='request'?'Review refund':action==='complete'?'Confirm money returned':'Cancel refund request'}
    button={action==='request'?'Create refund request':action==='complete'?'Confirm refund':'Cancel request'}
    busy={busy} close={close} submit={async e=>{
      e.preventDefault();if(busy)return;
      const values=Object.fromEntries(new FormData(e.currentTarget));
      setBusy(true);setError('');
      try{
        await api('tuition/refund','POST',{action,confirmed:true,...values,...(action==='request'?{paymentId:payment.id}:{refundId:refund!.id})});
        toast.success(action==='request'?'Refund request created':action==='complete'?'Refund recorded':'Refund request cancelled');
        close();reload();
      }catch(e){setError((e as Error).message);toast.error('Refund was not updated');}
      finally{setBusy(false);}
    }}>
    <p className="rounded-xl bg-slate-50 p-3 text-sm">{action==='request'?'Available for refund '+money(available):'Refund amount '+money(refund!.paise)}</p>
    {action==='request'?<>
      <Field label="Refund amount (INR)" name="amount" required  />
      <Field label="Reason for refund" name="reason" required  />
      <Notice warning>Review the original receipt and amount. This request reserves the amount until it is completed or cancelled.</Notice>
    </>:action==='complete'?<>
      <Field label="Return transaction or signed voucher reference" name="reference" required  />
      <Notice warning>Confirm only after returning the money and checking proof. Recording this refund restores the corresponding outstanding fees. If fees are waived, adjust the installment separately with a reason.</Notice>
    </>:<Notice warning>The reserved amount will become available for a new refund request.</Notice>}
    {error&&<Notice>{error}</Notice>}
  </Modal>
}
