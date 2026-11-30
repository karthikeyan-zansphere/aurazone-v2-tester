"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import CategoriesTab from "@/components/stores/CategoriesTab";

export default function CategoriesPage() {
  const { data } = useQuery({
    queryKey: ["admin", "stores"],
    queryFn: () => api.get<any[]>("/admin/stores"),
  });

  const stores = data?.data ?? [];
  const defaultStoreId = stores[0]?.id || "store-mock-1";

  return (
    <div className="space-y-6">
      <div>
        <p className="page-label">Catalog</p>
        <h1 className="page-title">Categories</h1>
      </div>
      <CategoriesTab storeId={defaultStoreId} />
    </div>
  );
}
