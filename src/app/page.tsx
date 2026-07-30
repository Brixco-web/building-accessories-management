"use client";

import { useEffect, useState } from "react";
import {
  Package,
  ArrowDownLeft,
  AlertTriangle,
  Users,
  Plus,
  Search,
  CheckCircle2,
  Boxes,
  Building2,
  RefreshCw,
  TrendingUp,
} from "lucide-react";

export default function Home() {
  const [activeTab, setActiveTab] = useState<"dashboard" | "inventory" | "stockin" | "suppliers">("dashboard");
  const [accessories, setAccessories] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [stockIns, setStockIns] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");

  // New Stock In Form state
  const [stockInForm, setStockInForm] = useState({
    referenceNumber: "",
    supplierId: "",
    notes: "",
    items: [{ accessoryId: "", quantity: 1, unitCost: 0 }],
  });

  // Modal / Form state for new accessory
  const [showAddAccessory, setShowAddAccessory] = useState(false);
  const [newAccessory, setNewAccessory] = useState({
    sku: "",
    name: "",
    description: "",
    categoryId: "",
    unit: "pcs",
    unitCost: 0,
    quantity: 0,
    minThreshold: 10,
    location: "",
  });

  const fetchData = async () => {
    setLoading(true);
    try {
      const [accRes, catRes, supRes, stockRes] = await Promise.all([
        fetch("/api/accessories"),
        fetch("/api/categories"),
        fetch("/api/suppliers"),
        fetch("/api/stock-in"),
      ]);

      const accData = await accRes.json();
      const catData = await catRes.json();
      const supData = await supRes.json();
      const stockData = await stockRes.json();

      setAccessories(Array.isArray(accData) ? accData : []);
      setCategories(Array.isArray(catData) ? catData : []);
      setSuppliers(Array.isArray(supData) ? supData : []);
      setStockIns(Array.isArray(stockData) ? stockData : []);
    } catch (error) {
      console.error("Failed to load data", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Compute metrics
  const totalStockItems = accessories.reduce((acc, curr) => acc + curr.quantity, 0);
  const totalValuation = accessories.reduce((acc, curr) => acc + curr.quantity * curr.unitCost, 0);
  const lowStockItems = accessories.filter((item) => item.quantity <= item.minThreshold);

  // Filtered accessories list
  const filteredAccessories = accessories.filter((item) => {
    const matchesSearch =
      item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.sku.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = selectedCategory === "all" || item.categoryId === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  // Stock In Form helper functions
  const addStockInRow = () => {
    setStockInForm({
      ...stockInForm,
      items: [...stockInForm.items, { accessoryId: "", quantity: 1, unitCost: 0 }],
    });
  };

  const updateStockInRow = (index: number, field: string, value: any) => {
    const newItems = [...stockInForm.items];
    newItems[index] = { ...newItems[index], [field]: value };
    setStockInForm({ ...stockInForm, items: newItems });
  };

  const removeStockInRow = (index: number) => {
    if (stockInForm.items.length === 1) return;
    setStockInForm({
      ...stockInForm,
      items: stockInForm.items.filter((_, i) => i !== index),
    });
  };

  const handleStockInSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stockInForm.referenceNumber || !stockInForm.supplierId) {
      alert("Please provide a Reference/Invoice Number and select a Supplier.");
      return;
    }

    try {
      const res = await fetch("/api/stock-in", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(stockInForm),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to record stock in");
      }

      alert("Stock In recorded successfully! Inventory levels updated.");
      setStockInForm({
        referenceNumber: "",
        supplierId: "",
        notes: "",
        items: [{ accessoryId: "", quantity: 1, unitCost: 0 }],
      });
      fetchData();
      setActiveTab("inventory");
    } catch (error: any) {
      alert(error.message);
    }
  };

  const handleAddAccessorySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch("/api/accessories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newAccessory),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to add accessory");
      }

      alert("Accessory added successfully!");
      setShowAddAccessory(false);
      setNewAccessory({
        sku: "",
        name: "",
        description: "",
        categoryId: "",
        unit: "pcs",
        unitCost: 0,
        quantity: 0,
        minThreshold: 10,
        location: "",
      });
      fetchData();
    } catch (error: any) {
      alert(error.message);
    }
  };

  return (
    <div className="flex h-screen bg-slate-950 text-slate-100 font-sans overflow-hidden">
      {/* Sidebar */}
      <aside className="w-64 bg-slate-900 border-r border-slate-800 flex flex-col justify-between p-4">
        <div>
          <div className="flex items-center gap-3 px-2 py-4 mb-6">
            <div className="bg-indigo-600 text-white p-2 rounded-xl shadow-lg shadow-indigo-600/30">
              <Boxes className="h-6 w-6" />
            </div>
            <div>
              <h1 className="font-bold text-lg leading-none tracking-tight">BuildStock</h1>
              <p className="text-xs text-slate-400 mt-1">Building Accessories System</p>
            </div>
          </div>

          <nav className="space-y-1">
            <button
              onClick={() => setActiveTab("dashboard")}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${
                activeTab === "dashboard"
                  ? "bg-indigo-600/20 text-indigo-400 border border-indigo-500/30"
                  : "text-slate-400 hover:bg-slate-800 hover:text-slate-200"
              }`}
            >
              <TrendingUp className="h-4 w-4" />
              Dashboard
            </button>

            <button
              onClick={() => setActiveTab("inventory")}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${
                activeTab === "inventory"
                  ? "bg-indigo-600/20 text-indigo-400 border border-indigo-500/30"
                  : "text-slate-400 hover:bg-slate-800 hover:text-slate-200"
              }`}
            >
              <Package className="h-4 w-4" />
              Inventory Stock
              {lowStockItems.length > 0 && (
                <span className="ml-auto bg-amber-500/20 text-amber-400 text-xs px-2 py-0.5 rounded-full font-semibold border border-amber-500/30">
                  {lowStockItems.length}
                </span>
              )}
            </button>

            <button
              onClick={() => setActiveTab("stockin")}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${
                activeTab === "stockin"
                  ? "bg-indigo-600/20 text-indigo-400 border border-indigo-500/30"
                  : "text-slate-400 hover:bg-slate-800 hover:text-slate-200"
              }`}
            >
              <ArrowDownLeft className="h-4 w-4 text-emerald-400" />
              Stock In Entry
            </button>

            <button
              onClick={() => setActiveTab("suppliers")}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${
                activeTab === "suppliers"
                  ? "bg-indigo-600/20 text-indigo-400 border border-indigo-500/30"
                  : "text-slate-400 hover:bg-slate-800 hover:text-slate-200"
              }`}
            >
              <Users className="h-4 w-4" />
              Suppliers
            </button>
          </nav>
        </div>

        <div className="border-t border-slate-800 pt-4 text-xs text-slate-500 text-center">
          Hosted on Vercel • Supabase DB
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col overflow-y-auto">
        {/* Header Bar */}
        <header className="border-b border-slate-800 bg-slate-900/50 backdrop-blur px-8 py-4 flex items-center justify-between sticky top-0 z-10">
          <div>
            <h2 className="text-xl font-bold capitalize text-slate-100">
              {activeTab === "stockin" ? "New Stock-In Entry" : activeTab}
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">Manage building accessories stock and inward deliveries</p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={fetchData}
              className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-sm transition-all border border-slate-700"
              title="Refresh Data"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            </button>

            <button
              onClick={() => setShowAddAccessory(true)}
              className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-medium rounded-lg text-sm transition-all shadow-lg shadow-indigo-600/20"
            >
              <Plus className="h-4 w-4" />
              Add Accessory
            </button>
          </div>
        </header>

        {/* Content Body */}
        <div className="p-8 space-y-8 flex-1">
          {/* Dashboard Tab */}
          {activeTab === "dashboard" && (
            <div className="space-y-8">
              {/* Metric Cards */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-sm">
                  <div className="flex items-center justify-between text-slate-400 text-xs font-medium">
                    Total Accessories
                    <Package className="h-4 w-4 text-indigo-400" />
                  </div>
                  <div className="text-2xl font-bold mt-2 text-slate-100">{accessories.length} Items</div>
                  <div className="text-xs text-slate-500 mt-1">{totalStockItems.toLocaleString()} units in warehouse</div>
                </div>

                <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-sm">
                  <div className="flex items-center justify-between text-slate-400 text-xs font-medium">
                    Stock Valuation
                    <TrendingUp className="h-4 w-4 text-emerald-400" />
                  </div>
                  <div className="text-2xl font-bold mt-2 text-emerald-400">${totalValuation.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                  <div className="text-xs text-slate-500 mt-1">Based on unit cost</div>
                </div>

                <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-sm">
                  <div className="flex items-center justify-between text-slate-400 text-xs font-medium">
                    Low Stock Alerts
                    <AlertTriangle className="h-4 w-4 text-amber-400" />
                  </div>
                  <div className="text-2xl font-bold mt-2 text-amber-400">{lowStockItems.length} Items</div>
                  <div className="text-xs text-slate-500 mt-1">At or below reorder threshold</div>
                </div>

                <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-sm">
                  <div className="flex items-center justify-between text-slate-400 text-xs font-medium">
                    Active Suppliers
                    <Building2 className="h-4 w-4 text-blue-400" />
                  </div>
                  <div className="text-2xl font-bold mt-2 text-slate-100">{suppliers.length} Vendors</div>
                  <div className="text-xs text-slate-500 mt-1">Registered suppliers</div>
                </div>
              </div>

              {/* Low Stock Alerts Table */}
              {lowStockItems.length > 0 && (
                <div className="bg-amber-950/20 border border-amber-500/30 rounded-xl p-6">
                  <div className="flex items-center gap-2 text-amber-400 font-bold text-base mb-4">
                    <AlertTriangle className="h-5 w-5" />
                    Low Stock Warning Requirements
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm text-slate-300">
                      <thead className="text-xs text-amber-400/80 uppercase border-b border-amber-500/20">
                        <tr>
                          <th className="pb-3 font-semibold">SKU</th>
                          <th className="pb-3 font-semibold">Item Name</th>
                          <th className="pb-3 font-semibold">Current Stock</th>
                          <th className="pb-3 font-semibold">Threshold</th>
                          <th className="pb-3 font-semibold">Location</th>
                          <th className="pb-3 font-semibold text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-amber-500/10">
                        {lowStockItems.map((item) => (
                          <tr key={item.id}>
                            <td className="py-3 font-mono text-xs">{item.sku}</td>
                            <td className="py-3 font-medium text-slate-100">{item.name}</td>
                            <td className="py-3 text-amber-400 font-bold">{item.quantity} {item.unit}</td>
                            <td className="py-3 text-slate-400">{item.minThreshold} {item.unit}</td>
                            <td className="py-3 text-slate-400">{item.location || "-"}</td>
                            <td className="py-3 text-right">
                              <button
                                onClick={() => {
                                  setStockInForm({
                                    ...stockInForm,
                                    items: [{ accessoryId: item.id, quantity: item.minThreshold * 2, unitCost: item.unitCost }],
                                  });
                                  setActiveTab("stockin");
                                }}
                                className="text-xs px-3 py-1 bg-amber-500/20 text-amber-300 hover:bg-amber-500/30 rounded border border-amber-500/30 transition-all"
                              >
                                Reorder Stock
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Recent Stock-In Receipts */}
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-6">
                <h3 className="font-bold text-base text-slate-100 mb-4 flex items-center gap-2">
                  <ArrowDownLeft className="h-5 w-5 text-emerald-400" />
                  Recent Inward Stock Receipts
                </h3>
                {stockIns.length === 0 ? (
                  <p className="text-sm text-slate-500">No stock-in receipts recorded yet.</p>
                ) : (
                  <div className="space-y-4">
                    {stockIns.slice(0, 5).map((stock) => (
                      <div key={stock.id} className="p-4 bg-slate-950 rounded-lg border border-slate-800 flex items-center justify-between">
                        <div>
                          <div className="font-semibold text-slate-200">
                            Invoice: {stock.referenceNumber}
                          </div>
                          <div className="text-xs text-slate-400 mt-0.5">
                            Supplier: {stock.supplier?.name} • Received {new Date(stock.receivedDate).toLocaleDateString()}
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="font-bold text-emerald-400 text-sm">
                            ${stock.totalCost.toFixed(2)}
                          </div>
                          <div className="text-xs text-slate-400">
                            {stock.items?.length || 0} items
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Inventory Stock Tab */}
          {activeTab === "inventory" && (
            <div className="space-y-6">
              {/* Search & Filter bar */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="relative w-full sm:w-80">
                  <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Search by SKU or item name..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-800 rounded-lg pl-9 pr-4 py-2 text-sm text-slate-200 focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div className="flex items-center gap-3 w-full sm:w-auto">
                  <select
                    value={selectedCategory}
                    onChange={(e) => setSelectedCategory(e.target.value)}
                    className="bg-slate-900 border border-slate-800 rounded-lg px-4 py-2 text-sm text-slate-200 focus:outline-none focus:border-indigo-500"
                  >
                    <option value="all">All Categories</option>
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Table */}
              <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-sm">
                <table className="w-full text-left text-sm text-slate-300">
                  <thead className="bg-slate-950/70 text-xs text-slate-400 uppercase border-b border-slate-800">
                    <tr>
                      <th className="p-4 font-semibold">SKU</th>
                      <th className="p-4 font-semibold">Item Name</th>
                      <th className="p-4 font-semibold">Category</th>
                      <th className="p-4 font-semibold">Stock Quantity</th>
                      <th className="p-4 font-semibold">Unit Cost</th>
                      <th className="p-4 font-semibold">Location</th>
                      <th className="p-4 font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {filteredAccessories.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="p-8 text-center text-slate-500">
                          No building accessories found.
                        </td>
                      </tr>
                    ) : (
                      filteredAccessories.map((item) => {
                        const isLow = item.quantity <= item.minThreshold;
                        return (
                          <tr key={item.id} className="hover:bg-slate-850/50 transition-all">
                            <td className="p-4 font-mono text-xs text-indigo-300">{item.sku}</td>
                            <td className="p-4 font-medium text-slate-100">{item.name}</td>
                            <td className="p-4 text-slate-400 text-xs">{item.category?.name || "-"}</td>
                            <td className="p-4 font-bold text-slate-200">
                              {item.quantity} <span className="text-xs font-normal text-slate-400">{item.unit}</span>
                            </td>
                            <td className="p-4 text-slate-300">${item.unitCost.toFixed(2)}</td>
                            <td className="p-4 text-slate-400 text-xs">{item.location || "-"}</td>
                            <td className="p-4">
                              {isLow ? (
                                <span className="inline-flex items-center gap-1 bg-amber-500/10 text-amber-400 border border-amber-500/20 text-xs px-2.5 py-1 rounded-full font-medium">
                                  <AlertTriangle className="h-3 w-3" /> Low Stock
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-xs px-2.5 py-1 rounded-full font-medium">
                                  <CheckCircle2 className="h-3 w-3" /> In Stock
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Stock In Entry Form */}
          {activeTab === "stockin" && (
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 max-w-4xl">
              <h3 className="text-lg font-bold text-slate-100 mb-6 flex items-center gap-2 border-b border-slate-800 pb-4">
                <ArrowDownLeft className="h-5 w-5 text-emerald-400" />
                Inward Delivery / Stock-In Receipt Input
              </h3>

              <form onSubmit={handleStockInSubmit} className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label className="block text-xs font-medium text-slate-400 mb-1">
                      Invoice / Delivery Note Reference # *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. INV-2026-089"
                      value={stockInForm.referenceNumber}
                      onChange={(e) => setStockInForm({ ...stockInForm, referenceNumber: e.target.value })}
                      className="w-full bg-slate-950 border border-slate-800 rounded-lg px-4 py-2 text-sm text-slate-200 focus:outline-none focus:border-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-400 mb-1">Supplier *</label>
                    <select
                      required
                      value={stockInForm.supplierId}
                      onChange={(e) => setStockInForm({ ...stockInForm, supplierId: e.target.value })}
                      className="w-full bg-slate-950 border border-slate-800 rounded-lg px-4 py-2 text-sm text-slate-200 focus:outline-none focus:border-indigo-500"
                    >
                      <option value="">Select a Supplier</option>
                      {suppliers.map((sup) => (
                        <option key={sup.id} value={sup.id}>
                          {sup.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Items list */}
                <div className="space-y-4 pt-4 border-t border-slate-800">
                  <div className="flex items-center justify-between">
                    <h4 className="font-semibold text-sm text-slate-200">Stock Line Items</h4>
                    <button
                      type="button"
                      onClick={addStockInRow}
                      className="text-xs flex items-center gap-1 text-indigo-400 hover:text-indigo-300 font-medium"
                    >
                      <Plus className="h-3.5 w-3.5" /> Add Another Item
                    </button>
                  </div>

                  {stockInForm.items.map((row, idx) => (
                    <div key={idx} className="flex items-center gap-4 bg-slate-950 p-4 rounded-lg border border-slate-800">
                      <div className="flex-1">
                        <label className="block text-xs font-medium text-slate-500 mb-1">Accessory Item</label>
                        <select
                          required
                          value={row.accessoryId}
                          onChange={(e) => updateStockInRow(idx, "accessoryId", e.target.value)}
                          className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-sm text-slate-200 focus:outline-none focus:border-indigo-500"
                        >
                          <option value="">Select Accessory</option>
                          {accessories.map((acc) => (
                            <option key={acc.id} value={acc.id}>
                              {acc.name} ({acc.sku}) - Current: {acc.quantity} {acc.unit}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="w-28">
                        <label className="block text-xs font-medium text-slate-500 mb-1">Qty Received</label>
                        <input
                          type="number"
                          min="1"
                          required
                          value={row.quantity}
                          onChange={(e) => updateStockInRow(idx, "quantity", e.target.value)}
                          className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-sm text-slate-200 focus:outline-none focus:border-indigo-500"
                        />
                      </div>

                      <div className="w-32">
                        <label className="block text-xs font-medium text-slate-500 mb-1">Unit Cost ($)</label>
                        <input
                          type="number"
                          step="0.01"
                          required
                          value={row.unitCost}
                          onChange={(e) => updateStockInRow(idx, "unitCost", e.target.value)}
                          className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-sm text-slate-200 focus:outline-none focus:border-indigo-500"
                        />
                      </div>

                      {stockInForm.items.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeStockInRow(idx)}
                          className="mt-5 text-rose-400 hover:text-rose-300 text-xs"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">Notes / Receiving Remarks</label>
                  <textarea
                    rows={2}
                    placeholder="Optional notes regarding condition, delivery driver, etc."
                    value={stockInForm.notes}
                    onChange={(e) => setStockInForm({ ...stockInForm, notes: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-4 py-2 text-sm text-slate-200 focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div className="pt-4 border-t border-slate-800 flex justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setActiveTab("inventory")}
                    className="px-4 py-2 bg-slate-800 text-slate-300 rounded-lg text-sm hover:bg-slate-700 transition-all"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-6 py-2 bg-emerald-600 text-white font-medium rounded-lg text-sm hover:bg-emerald-500 transition-all shadow-lg shadow-emerald-600/20"
                  >
                    Save Stock-In & Update Inventory
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* Suppliers Tab */}
          {activeTab === "suppliers" && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {suppliers.map((sup) => (
                  <div key={sup.id} className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="font-bold text-lg text-slate-100">{sup.name}</h4>
                      <Building2 className="h-5 w-5 text-indigo-400" />
                    </div>
                    <div className="text-sm text-slate-400 space-y-1">
                      <div>Contact: <span className="text-slate-200 font-medium">{sup.contactPerson || "N/A"}</span></div>
                      <div>Phone: <span className="text-slate-200">{sup.phone || "N/A"}</span></div>
                      <div>Email: <span className="text-slate-200">{sup.email || "N/A"}</span></div>
                      <div>Address: <span className="text-slate-200">{sup.address || "N/A"}</span></div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Add Accessory Modal */}
      {showAddAccessory && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 max-w-lg w-full space-y-4">
            <h3 className="text-lg font-bold text-slate-100">Add New Accessory</h3>

            <form onSubmit={handleAddAccessorySubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">SKU *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. BOLT-M8-50"
                    value={newAccessory.sku}
                    onChange={(e) => setNewAccessory({ ...newAccessory, sku: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-sm text-slate-200 focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">Category *</label>
                  <select
                    required
                    value={newAccessory.categoryId}
                    onChange={(e) => setNewAccessory({ ...newAccessory, categoryId: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-sm text-slate-200 focus:outline-none focus:border-indigo-500"
                  >
                    <option value="">Select Category</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Item Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. M8 x 50mm Structural Bolt"
                  value={newAccessory.name}
                  onChange={(e) => setNewAccessory({ ...newAccessory, name: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-sm text-slate-200 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">Unit</label>
                  <input
                    type="text"
                    placeholder="pcs, box"
                    value={newAccessory.unit}
                    onChange={(e) => setNewAccessory({ ...newAccessory, unit: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-sm text-slate-200 focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">Unit Cost ($)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={newAccessory.unitCost}
                    onChange={(e) => setNewAccessory({ ...newAccessory, unitCost: parseFloat(e.target.value) })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-sm text-slate-200 focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">Initial Qty</label>
                  <input
                    type="number"
                    value={newAccessory.quantity}
                    onChange={(e) => setNewAccessory({ ...newAccessory, quantity: parseInt(e.target.value) })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-sm text-slate-200 focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">Low Stock Alert Min Qty</label>
                  <input
                    type="number"
                    value={newAccessory.minThreshold}
                    onChange={(e) => setNewAccessory({ ...newAccessory, minThreshold: parseInt(e.target.value) })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-sm text-slate-200 focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">Warehouse Location</label>
                  <input
                    type="text"
                    placeholder="e.g. Shelf A4"
                    value={newAccessory.location}
                    onChange={(e) => setNewAccessory({ ...newAccessory, location: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-sm text-slate-200 focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="pt-4 flex justify-end gap-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowAddAccessory(false)}
                  className="px-4 py-2 bg-slate-800 text-slate-300 text-sm rounded-lg hover:bg-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-indigo-600 text-white font-medium text-sm rounded-lg hover:bg-indigo-500"
                >
                  Create Item
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
