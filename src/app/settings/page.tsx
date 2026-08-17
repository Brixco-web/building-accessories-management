'use client';

import { useState } from 'react';
import { useSession } from 'next-auth/react';
import AppShell from '@/components/AppShell';
import ActionButton from '@/components/ActionButton';
import { useAsyncAction } from '@/hooks/useAsyncAction';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchJson } from '@/lib/api/client';
import { queryKeys, staleTimes } from '@/lib/api/query-keys';
import { Settings, User, Lock, Users, Shield, Building2, Plus, Trash2, X, KeyRound } from 'lucide-react';
import { STAFF_DEFAULT_PASSWORD } from '@/lib/passwords';

interface Staff {
  id: string;
  username: string;
  fullName: string;
  role: string;
  createdAt: string;
}

export default function SettingsPage() {
  const { data: session, status } = useSession();
  const isOwner = session?.user?.role === 'OWNER';
  const queryClient = useQueryClient();
  
  // My Account States
  const [newUsername, setNewUsername] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [accountMsg, setAccountMsg] = useState({ type: '', text: '' });
  
  // Staff Management States
  const [isAddStaffOpen, setIsAddStaffOpen] = useState(false);
  const [isDeleteStaffOpen, setIsDeleteStaffOpen] = useState(false);
  const [isResetPasswordOpen, setIsResetPasswordOpen] = useState(false);
  const [selectedStaff, setSelectedStaff] = useState<Staff | null>(null);
  
  const [addStaffForm, setAddStaffForm] = useState({
    fullName: '',
    username: '',
    password: '',
    role: 'STAFF'
  });

  const { data: staff = [], isLoading: loadingStaff } = useQuery({
    queryKey: queryKeys.users,
    queryFn: () => fetchJson<Staff[]>('/api/users'),
    enabled: isOwner,
    staleTime: staleTimes.default,
  });

  const refreshStaff = () => {
    queryClient.invalidateQueries({ queryKey: queryKeys.users });
  };

  const { run: handleUpdateUsername, loading: updatingUsername } = useAsyncAction(async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session?.user?.id) return;
    try {
      const res = await fetch(`/api/users/${session.user.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: newUsername })
      });
      if (res.ok) {
        setAccountMsg({ type: 'success', text: 'Username updated successfully. Please sign in again.' });
      } else {
        setAccountMsg({ type: 'error', text: 'Failed to update username.' });
      }
    } catch {
      setAccountMsg({ type: 'error', text: 'An error occurred.' });
    }
  });

  const { run: handleUpdatePassword, loading: updatingPassword } = useAsyncAction(async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      setAccountMsg({ type: 'error', text: 'New passwords do not match.' });
      return;
    }
    try {
      const res = await fetch('/api/settings/password', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword })
      });
      if (res.ok) {
        setAccountMsg({ type: 'success', text: 'Password updated successfully.' });
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
      } else {
        const data = await res.json().catch(() => ({}));
        setAccountMsg({ type: 'error', text: data.error || 'Failed to update password.' });
      }
    } catch {
      setAccountMsg({ type: 'error', text: 'An error occurred.' });
    }
  });

  const { run: handleAddStaffSubmit, loading: addingStaff } = useAsyncAction(async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(addStaffForm)
      });
      if (res.ok) {
        setIsAddStaffOpen(false);
        setAddStaffForm({ fullName: '', username: '', password: '', role: 'STAFF' });
        refreshStaff();
      } else {
        alert('Failed to add staff');
      }
    } catch (error) {
      console.error(error);
    }
  });

  const { run: handleDeleteStaffConfirm, loading: deletingStaff } = useAsyncAction(async () => {
    if (!selectedStaff) return;
    try {
      const res = await fetch(`/api/users/${selectedStaff.id}`, {
        method: 'DELETE'
      });
      if (res.ok) {
        setIsDeleteStaffOpen(false);
        refreshStaff();
      } else {
        alert('Failed to delete staff');
      }
    } catch (error) {
      console.error(error);
    }
  });

  const { run: handleResetStaffPassword, loading: resettingPassword } = useAsyncAction(async () => {
    if (!selectedStaff) return;
    try {
      const res = await fetch(`/api/users/${selectedStaff.id}/reset-password`, {
        method: 'POST',
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setIsResetPasswordOpen(false);
        setSelectedStaff(null);
        setAccountMsg({
          type: 'success',
          text: data.message || `Password reset to "${STAFF_DEFAULT_PASSWORD}". Staff must change it on next login.`,
        });
      } else {
        alert(data.error || 'Failed to reset password');
      }
    } catch (error) {
      console.error(error);
      alert('Failed to reset password');
    }
  });

  const openResetPassword = (user: Staff) => {
    setSelectedStaff(user);
    setIsResetPasswordOpen(true);
  };

  if (status === 'loading') {
    return (
      <AppShell>
        <div className="p-6 space-y-4 animate-pulse">
          <div className="h-8 bg-gray-200 rounded w-1/4 mb-6"></div>
          <div className="h-64 bg-gray-200 rounded-2xl w-full max-w-3xl"></div>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex items-center gap-2">
          <Settings className="w-5 h-5 text-gray-600 shrink-0" />
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900">Settings</h1>
        </div>

        {accountMsg.text && (
          <div className={`p-4 rounded-xl text-sm ${accountMsg.type === 'error' ? 'bg-red-50 text-red-700 border border-red-100' : 'bg-green-50 text-green-700 border border-green-100'}`}>
            {accountMsg.text}
          </div>
        )}

        <div className="space-y-8">
          {/* Section 1: My Account */}
          <section className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-100 flex items-center gap-2">
              <User className="w-5 h-5 text-blue-600" />
              <h2 className="text-lg font-medium text-gray-800">My Account</h2>
            </div>
            <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-8">
              <form onSubmit={handleUpdateUsername} className="space-y-4">
                <h3 className="text-sm font-medium text-gray-700 mb-2">Change Username</h3>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-gray-500 uppercase tracking-wider">Current Username</label>
                  <p className="text-sm text-gray-800 bg-gray-50 px-3 py-2 rounded-xl border border-gray-100">{session?.user?.username || '-'}</p>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-gray-600 uppercase tracking-wider">New Username</label>
                  <input required type="text" value={newUsername} onChange={e => setNewUsername(e.target.value)} className="w-full px-3 py-2 border rounded-xl text-sm focus:ring-2 focus:ring-blue-500 outline-none" />
                </div>
                <ActionButton type="submit" loading={updatingUsername} loadingText="Saving..." className="px-4 py-2 text-sm font-medium text-white bg-gray-900 hover:bg-gray-800 rounded-xl transition-colors w-full sm:w-auto disabled:opacity-60">Update Username</ActionButton>
              </form>

              <form onSubmit={handleUpdatePassword} className="space-y-4">
                <h3 className="text-sm font-medium text-gray-700 mb-2 flex items-center gap-1.5">
                  <Lock className="w-4 h-4" /> Change Password
                </h3>
                <p className="text-xs text-gray-500">Update your owner login password. You will need your current password.</p>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-gray-600 uppercase tracking-wider">Current Password</label>
                  <input required type="password" value={currentPassword} onChange={e => setCurrentPassword(e.target.value)} className="w-full px-3 py-2 border rounded-xl text-sm focus:ring-2 focus:ring-blue-500 outline-none" />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-gray-600 uppercase tracking-wider">New Password</label>
                  <input required type="password" value={newPassword} onChange={e => setNewPassword(e.target.value)} className="w-full px-3 py-2 border rounded-xl text-sm focus:ring-2 focus:ring-blue-500 outline-none" />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-gray-600 uppercase tracking-wider">Confirm New Password</label>
                  <input required type="password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} className="w-full px-3 py-2 border rounded-xl text-sm focus:ring-2 focus:ring-blue-500 outline-none" />
                </div>
                <ActionButton type="submit" loading={updatingPassword} loadingText="Saving..." className="px-4 py-2 text-sm font-medium text-white bg-gray-900 hover:bg-gray-800 rounded-xl transition-colors w-full sm:w-auto disabled:opacity-60">Update Password</ActionButton>
              </form>
            </div>
          </section>

          {/* Owner Only Sections */}
          {isOwner && (
            <>
              {/* Section 2: Staff Management */}
              <section className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Users className="w-5 h-5 text-purple-600" />
                    <h2 className="text-lg font-medium text-gray-800">Staff Management</h2>
                  </div>
                  <button onClick={() => setIsAddStaffOpen(true)} className="px-3 py-1.5 bg-purple-50 text-purple-700 hover:bg-purple-100 rounded-lg text-sm font-medium flex items-center gap-1.5 transition-colors">
                    <Plus className="w-4 h-4" /> Add New Staff
                  </button>
                </div>
                
                {loadingStaff ? (
                  <div className="p-6 text-center text-sm text-gray-500">Loading staff...</div>
                ) : staff.length === 0 ? (
                  <div className="p-6 text-center text-sm text-gray-500">No staff found.</div>
                ) : (
                  <>
                    {/* Desktop table */}
                    <div className="hidden md:block overflow-x-auto">
                      <table className="w-full text-left text-sm whitespace-nowrap">
                        <thead className="bg-gray-50/50 text-gray-600 border-b border-gray-100">
                          <tr>
                            <th className="px-6 py-3 font-medium">Username</th>
                            <th className="px-6 py-3 font-medium">Full Name</th>
                            <th className="px-6 py-3 font-medium">Role</th>
                            <th className="px-6 py-3 font-medium">Date Created</th>
                            <th className="px-6 py-3 font-medium text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                          {staff.map(user => (
                            <tr key={user.id} className="hover:bg-gray-50/50 transition-colors">
                              <td className="px-6 py-3 font-medium text-gray-900">{user.username}</td>
                              <td className="px-6 py-3 text-gray-600">{user.fullName}</td>
                              <td className="px-6 py-3">
                                <span className={`px-2 py-1 text-[10px] font-semibold border rounded-md ${user.role === 'OWNER' ? 'bg-amber-50 text-amber-700 border-amber-200' : 'bg-blue-50 text-blue-700 border-blue-200'}`}>
                                  {user.role}
                                </span>
                              </td>
                              <td className="px-6 py-3 text-gray-500 text-xs">{new Date(user.createdAt).toLocaleDateString()}</td>
                              <td className="px-6 py-3 text-right">
                                {user.id !== session?.user?.id && user.role === 'STAFF' && (
                                  <div className="flex justify-end gap-1">
                                    <button
                                      onClick={() => openResetPassword(user)}
                                      className="p-1.5 text-slate-400 hover:text-amber-600 hover:bg-amber-50 rounded-lg transition-colors"
                                      title="Reset password to default"
                                    >
                                      <KeyRound className="w-4 h-4" />
                                    </button>
                                    <button
                                      onClick={() => { setSelectedStaff(user); setIsDeleteStaffOpen(true); }}
                                      className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                                      title="Delete Staff"
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </button>
                                  </div>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {/* Mobile panels */}
                    <div className="md:hidden divide-y divide-gray-100">
                      {staff.map(user => (
                        <div key={user.id} className="px-4 py-3.5 hover:bg-gray-50/50 transition-colors">
                          <div className="flex items-center justify-between gap-2 min-w-0">
                            <div className="min-w-0">
                              <p className="font-medium text-gray-900 truncate">{user.fullName}</p>
                              <p className="text-xs text-gray-500 truncate mt-0.5">@{user.username}</p>
                            </div>
                            {user.id !== session?.user?.id && user.role === 'STAFF' && (
                              <div className="flex gap-0.5 shrink-0">
                                <button
                                  onClick={() => openResetPassword(user)}
                                  className="p-1.5 text-slate-400 hover:text-amber-600 hover:bg-amber-50 rounded-lg transition-colors"
                                  title="Reset password"
                                >
                                  <KeyRound className="w-4 h-4" />
                                </button>
                                <button
                                  onClick={() => { setSelectedStaff(user); setIsDeleteStaffOpen(true); }}
                                  className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                                  title="Delete Staff"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            )}
                          </div>
                          <div className="flex items-center justify-between gap-2 mt-2">
                            <span className={`px-2 py-0.5 text-[10px] font-semibold border rounded-md ${user.role === 'OWNER' ? 'bg-amber-50 text-amber-700 border-amber-200' : 'bg-blue-50 text-blue-700 border-blue-200'}`}>
                              {user.role}
                            </span>
                            <span className="text-xs text-gray-500">{new Date(user.createdAt).toLocaleDateString()}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </section>

              {/* Section 3: Shop Information */}
              <section className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                <div className="px-6 py-4 border-b border-gray-100 flex items-center gap-2">
                  <Building2 className="w-5 h-5 text-teal-600" />
                  <h2 className="text-lg font-medium text-gray-800">Shop Information</h2>
                </div>
                <div className="p-6 grid grid-cols-1 sm:grid-cols-3 gap-6">
                  <div>
                    <p className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-1">Shop Name</p>
                    <p className="text-sm font-medium text-gray-900">Apex Building Accessories & Hardware</p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-1">System Provider</p>
                    <p className="text-sm font-medium text-gray-900">Brixco Web Systems</p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-1">System Version</p>
                    <p className="text-sm font-medium text-gray-900">1.0.0</p>
                  </div>
                </div>
              </section>
            </>
          )}
        </div>
      </div>

      {/* Add Staff Modal */}
      {isAddStaffOpen && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/40 backdrop-blur-sm p-4 animate-in fade-in">
          <div className="bg-white rounded-2xl w-full max-w-sm shadow-xl border border-gray-100 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-5 border-b border-gray-100 sticky top-0 bg-white/95 backdrop-blur z-10">
              <h2 className="text-lg font-semibold text-gray-800 flex items-center gap-2"><Shield className="w-5 h-5 text-purple-600"/> Add New Staff</h2>
              <button onClick={() => setIsAddStaffOpen(false)} className="text-gray-400 hover:text-gray-600 transition-colors p-1 rounded-lg hover:bg-gray-100">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleAddStaffSubmit} className="p-5 space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-medium text-gray-600 uppercase tracking-wider">Full Name *</label>
                <input required type="text" value={addStaffForm.fullName} onChange={e => setAddStaffForm({...addStaffForm, fullName: e.target.value})} className="w-full px-3 py-2 border rounded-xl text-sm focus:ring-2 focus:ring-purple-500 outline-none" />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-gray-600 uppercase tracking-wider">Username *</label>
                <input required type="text" value={addStaffForm.username} onChange={e => setAddStaffForm({...addStaffForm, username: e.target.value})} className="w-full px-3 py-2 border rounded-xl text-sm focus:ring-2 focus:ring-purple-500 outline-none" />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-gray-600 uppercase tracking-wider">Password *</label>
                <input required type="password" value={addStaffForm.password} onChange={e => setAddStaffForm({...addStaffForm, password: e.target.value})} className="w-full px-3 py-2 border rounded-xl text-sm focus:ring-2 focus:ring-purple-500 outline-none" />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-gray-600 uppercase tracking-wider">Role</label>
                <select value={addStaffForm.role} onChange={e => setAddStaffForm({...addStaffForm, role: e.target.value})} className="w-full px-3 py-2 border rounded-xl text-sm focus:ring-2 focus:ring-purple-500 outline-none">
                  <option value="STAFF">Staff</option>
                  <option value="OWNER">Owner</option>
                </select>
              </div>
              <div className="pt-4 flex justify-end gap-3 sticky bottom-0 bg-white">
                <button type="button" onClick={() => setIsAddStaffOpen(false)} className="px-4 py-2 text-sm font-medium text-gray-600 bg-gray-50 hover:bg-gray-100 rounded-xl transition-colors">Cancel</button>
                <ActionButton type="submit" loading={addingStaff} loadingText="Adding..." className="px-4 py-2 text-sm font-medium text-white bg-purple-600 hover:bg-purple-700 rounded-xl transition-colors shadow-sm disabled:opacity-60">Add Staff</ActionButton>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reset Staff Password Modal */}
      {isResetPasswordOpen && selectedStaff && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/40 backdrop-blur-sm p-4 animate-in fade-in">
          <div className="bg-white rounded-2xl w-full max-w-sm shadow-xl border border-gray-100 p-6 text-center space-y-4">
            <div className="w-12 h-12 bg-amber-50 text-amber-600 rounded-full flex items-center justify-center mx-auto">
              <KeyRound className="w-6 h-6" />
            </div>
            <h2 className="text-lg font-semibold text-gray-800">Reset Staff Password?</h2>
            <p className="text-sm text-gray-500">
              Reset password for <span className="font-semibold text-gray-700">{selectedStaff.fullName}</span> to{' '}
              <span className="font-mono font-semibold text-amber-700">{STAFF_DEFAULT_PASSWORD}</span>.
              They will be required to choose a new password the next time they sign in.
            </p>
            <div className="pt-2 flex justify-center gap-3">
              <button
                onClick={() => { setIsResetPasswordOpen(false); setSelectedStaff(null); }}
                className="px-4 py-2 text-sm font-medium text-gray-600 bg-gray-50 hover:bg-gray-100 rounded-xl transition-colors flex-1"
              >
                Cancel
              </button>
              <ActionButton
                onClick={handleResetStaffPassword}
                loading={resettingPassword}
                loadingText="Resetting..."
                className="px-4 py-2 text-sm font-medium text-white bg-amber-600 hover:bg-amber-700 rounded-xl transition-colors shadow-sm flex-1 disabled:opacity-60"
              >
                Reset Password
              </ActionButton>
            </div>
          </div>
        </div>
      )}

      {/* Delete Staff Confirmation Modal */}
      {isDeleteStaffOpen && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/40 backdrop-blur-sm p-4 animate-in fade-in">
          <div className="bg-white rounded-2xl w-full max-w-sm shadow-xl border border-gray-100 max-h-[90vh] overflow-y-auto p-6 text-center space-y-4">
            <div className="w-12 h-12 bg-red-50 text-red-600 rounded-full flex items-center justify-center mx-auto">
              <Trash2 className="w-6 h-6" />
            </div>
            <h2 className="text-lg font-semibold text-gray-800">Delete Staff Member?</h2>
            <p className="text-sm text-gray-500">
              Are you sure you want to delete <span className="font-semibold text-gray-700">{selectedStaff?.fullName}</span> ({selectedStaff?.username})? They will no longer be able to log in.
            </p>
            <div className="pt-2 flex justify-center gap-3">
              <button onClick={() => setIsDeleteStaffOpen(false)} className="px-4 py-2 text-sm font-medium text-gray-600 bg-gray-50 hover:bg-gray-100 rounded-xl transition-colors flex-1">Cancel</button>
              <ActionButton onClick={handleDeleteStaffConfirm} loading={deletingStaff} loadingText="Deleting..." className="px-4 py-2 text-sm font-medium text-white bg-red-600 hover:bg-red-700 rounded-xl transition-colors shadow-sm flex-1 disabled:opacity-60">Yes, Delete</ActionButton>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
