import { redirect } from 'next/navigation';

export default function StockInRedirectPage() {
  redirect('/orders');
}
