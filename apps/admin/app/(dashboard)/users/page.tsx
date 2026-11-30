"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useAuthStore } from "@/stores/auth.store";
import { ShieldAlert, Plus, Edit2, Trash2, X, AlertCircle } from "lucide-react";

interface AdminUser {
  id: string;
  email: string;
  fullName: string | null;
  role: "SUPER_ADMIN" | "STORE_MANAGER";
  isActive?: boolean;
}

export default function AdminUsersPage() {
  const queryClient = useQueryClient();
  const { user } = useAuthStore();
  const isSuperAdmin = user?.role === "SUPER_ADMIN";

  const [showForm, setShowForm] = useState(false);
  const [editingUser, setEditingUser] = useState<AdminUser | null>(null);
  const [form, setForm] = useState({
    fullName: "",
    email: "",
    password: "",
    role: "",
  });
  const [localError, setLocalError] = useState<string | null>(null);
  const [pageError, setPageError] = useState<string | null>(null);

  const { data: usersData, isLoading } = useQuery({
    queryKey: ["admin", "users"],
    queryFn: () => api.get<AdminUser[]>("/admin/users"),
    enabled: isSuperAdmin,
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["admin", "users"] });
  };

  const resetForm = () => {
    setShowForm(false);
    setEditingUser(null);
    setLocalError(null);
    setForm({ fullName: "", email: "", password: "", role: "" });
  };

  const createMutation = useMutation({
    mutationFn: (payload: any) => api.post("/admin/users", payload),
    onSuccess: () => {
      invalidate();
      resetForm();
    },
    onError: (err: any) => {
      setLocalError(err?.message || "Failed to create administrative user.");
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: any }) =>
      api.put(`/admin/users/${id}`, payload),
    onSuccess: () => {
      invalidate();
      resetForm();
    },
    onError: (err: any) => {
      setLocalError(err?.message || "Failed to update administrative user.");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/admin/users/${id}`),
    onSuccess: () => {
      setPageError(null);
      invalidate();
    },
    onError: (err: any) => {
      setPageError(err?.message || "Cannot delete this administrative user.");
    },
  });

  if (!isSuperAdmin) {
    return (
      <div
        data-testid="access-denied"
        className="rounded-2xl border border-red-500/20 bg-red-500/10 p-8 text-center space-y-3 max-w-lg mx-auto mt-12"
      >
        <ShieldAlert size={48} className="mx-auto text-red-500" />
        <h1 className="text-xl font-bold text-red-600">Access Denied</h1>
        <p className="text-sm text-[var(--color-text-secondary)]">
          You do not have permission to access Administrative User Management. Super Admin privileges required.
        </p>
      </div>
    );
  }

  const allUsers = Array.isArray(usersData?.data) ? usersData.data : [];
  const adminUsers = allUsers.filter(
    (u) => u.role === "SUPER_ADMIN" || u.role === "STORE_MANAGER"
  );

  const openCreate = () => {
    setPageError(null);
    setEditingUser(null);
    setLocalError(null);
    setForm({ fullName: "", email: "", password: "", role: "" });
    setShowForm(true);
  };

  const openEdit = (target: AdminUser) => {
    setPageError(null);
    setEditingUser(target);
    setLocalError(null);
    setForm({
      fullName: target.fullName ?? "",
      email: target.email,
      password: "",
      role: target.role,
    });
    setShowForm(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);

    const trimmedEmail = form.email.trim();
    if (!editingUser) {
      if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
        setLocalError("Please enter a valid email address.");
        return;
      }
      if (!form.password.trim()) {
        setLocalError("Password is required.");
        return;
      }
    }

    if (!form.role) {
      setLocalError("Role is required.");
      return;
    }

    if (editingUser) {
      updateMutation.mutate({
        id: editingUser.id,
        payload: {
          fullName: form.fullName.trim() || undefined,
          role: form.role,
        },
      });
    } else {
      createMutation.mutate({
        fullName: form.fullName.trim() || undefined,
        email: trimmedEmail,
        password: form.password,
        role: form.role,
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <p className="page-label">System</p>
          <h1 className="page-title">Administrative Users</h1>
        </div>
        <button
          type="button"
          data-testid="add-user-btn"
          onClick={openCreate}
          className="btn-primary flex items-center gap-2"
        >
          <Plus size={16} /> Add User
        </button>
      </div>

      {pageError && (
        <div
          data-testid="users-page-error"
          className="flex items-center gap-2 rounded-lg bg-red-500/10 border border-red-500/20 p-3 text-xs text-red-600"
        >
          <AlertCircle size={15} className="shrink-0" />
          <span>{pageError}</span>
        </div>
      )}

      {showForm && (
        <form
          onSubmit={handleSubmit}
          noValidate
          data-testid="user-form"
          className="card p-5 space-y-4 fade-in"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[var(--color-text-primary)]">
              {editingUser ? "Edit Administrative User" : "Create Administrative User"}
            </h2>
            <button
              type="button"
              onClick={resetForm}
              className="text-[var(--color-text-tertiary)] hover:text-[var(--color-text-primary)]"
            >
              <X size={16} />
            </button>
          </div>

          {localError && (
            <div
              data-testid="user-form-error"
              className="flex items-center gap-2 rounded-lg bg-red-500/10 border border-red-500/20 p-2.5 text-xs text-red-600"
            >
              <AlertCircle size={14} className="shrink-0" />
              <span>{localError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="form-label" htmlFor="admin-user-name">Full Name</label>
              <input
                id="admin-user-name"
                name="fullName"
                data-testid="user-name-input"
                type="text"
                className="form-input"
                value={form.fullName}
                onChange={(e) => setForm((f) => ({ ...f, fullName: e.target.value }))}
                placeholder="Jane Manager"
              />
            </div>

            <div>
              <label className="form-label" htmlFor="admin-user-email">Email</label>
              <input
                id="admin-user-email"
                name="email"
                data-testid="user-email-input"
                type="email"
                className="form-input"
                disabled={!!editingUser}
                value={form.email}
                onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                placeholder="manager@aurazone.com"
              />
            </div>

            {!editingUser && (
              <div>
                <label className="form-label" htmlFor="admin-user-password">Password</label>
                <input
                  id="admin-user-password"
                  name="password"
                  data-testid="user-password-input"
                  type="password"
                  className="form-input"
                  value={form.password}
                  onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
                  placeholder="Minimum 8 characters"
                />
              </div>
            )}

            <div>
              <label className="form-label" htmlFor="admin-user-role">Role</label>
              <select
                id="admin-user-role"
                name="role"
                data-testid="user-role-select"
                className="form-input"
                value={form.role}
                onChange={(e) => setForm((f) => ({ ...f, role: e.target.value }))}
              >
                <option value="">Select role</option>
                <option value="STORE_MANAGER">Store Manager</option>
                <option value="SUPER_ADMIN">Super Admin</option>
              </select>
            </div>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              data-testid="user-cancel-btn"
              onClick={resetForm}
              className="btn-secondary text-xs"
            >
              Cancel
            </button>
            <button
              type="submit"
              data-testid="user-submit-btn"
              disabled={createMutation.isPending || updateMutation.isPending}
              className="btn-primary text-xs"
            >
              {createMutation.isPending || updateMutation.isPending
                ? "Saving..."
                : editingUser
                ? "Save Changes"
                : "Create User"}
            </button>
          </div>
        </form>
      )}

      <div className="card overflow-hidden">
        <table className="w-full text-left text-sm" data-testid="admin-users-table">
          <thead className="border-b border-[var(--color-border)] bg-[var(--color-bg-muted)] text-xs text-[var(--color-text-tertiary)] uppercase font-semibold">
            <tr>
              <th className="px-6 py-3">User</th>
              <th className="px-6 py-3">Role</th>
              <th className="px-6 py-3">Status</th>
              <th className="px-6 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--color-border)]">
            {isLoading ? (
              <tr>
                <td colSpan={4} className="px-6 py-8 text-center text-xs text-[var(--color-text-tertiary)]">
                  Loading administrative users...
                </td>
              </tr>
            ) : adminUsers.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-6 py-8 text-center text-xs text-[var(--color-text-tertiary)]">
                  No administrative users found.
                </td>
              </tr>
            ) : (
              adminUsers.map((u) => (
                <tr
                  key={u.id}
                  data-testid="admin-user-row"
                  className="hover:bg-[var(--color-bg-muted)]/50 transition-colors"
                >
                  <td className="px-6 py-4">
                    <p className="font-semibold text-[var(--color-text-primary)]">{u.fullName ?? u.email}</p>
                    <p className="text-xs text-[var(--color-text-tertiary)]">{u.email}</p>
                  </td>
                  <td className="px-6 py-4">
                    <span
                      data-testid="user-role-badge"
                      className="inline-flex rounded-full bg-blue-100 text-blue-800 text-[10px] font-bold px-2.5 py-0.5"
                    >
                      {u.role}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <span
                      className={`inline-flex rounded-full text-[10px] font-bold px-2.5 py-0.5 ${
                        u.isActive !== false ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-800"
                      }`}
                    >
                      {u.isActive !== false ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        data-testid="user-edit-btn"
                        onClick={() => openEdit(u)}
                        className="flex h-7 w-7 items-center justify-center rounded-md hover:bg-[var(--color-bg-muted)] text-[var(--color-text-secondary)] hover:text-[var(--color-accent)] transition-colors"
                        title="Edit user"
                      >
                        <Edit2 size={13} />
                      </button>
                      <button
                        type="button"
                        data-testid="user-delete-btn"
                        onClick={() => {
                          if (confirm(`Delete administrative user "${u.fullName ?? u.email}"?`)) {
                            deleteMutation.mutate(u.id);
                          }
                        }}
                        className="flex h-7 w-7 items-center justify-center rounded-md hover:bg-red-50 text-[var(--color-text-secondary)] hover:text-red-500 transition-colors"
                        title="Delete user"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
