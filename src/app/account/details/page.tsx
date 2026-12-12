import { getSessionUser } from '@/lib/auth';
import { redirect } from 'next/navigation';
import AccountDetailsForm from './AccountDetailsForm';

export const dynamic = 'force-dynamic';

export default async function AccountDetailsPage() {
  const user = await getSessionUser();

  if (!user) {
    redirect('/login');
  }

  const initialData = {
    firstName: user.firstName || '',
    lastName: user.lastName || '',
    displayName: user.displayName || user.username || user.email?.split('@')[0] || '',
    email: user.email || '',
  };

  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-100 overflow-hidden">
      <div className="p-6 md:p-8">
        <AccountDetailsForm initialData={initialData} />
      </div>
    </div>
  );
}
