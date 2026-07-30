"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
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

  // Stock In Form state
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
    <div className="min-h-screen bg-slate-100 text-slate-900 font-sans flex flex-col">
      {/* Top Professional Header Bar */}
      <header className="bg-white border-b border-slate-200 shadow-xs sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-slate-800 p-2 rounded-lg text-white">
              <Boxes className="h-5 w-5" />
            </div>
            <div>
              <span className="font-bold text-lg text-slate-900 tracking-tight font-serif">BRIXCO</span>
              <span className="text-xs text-slate-500 block -mt-1">Building Accessories Management</span>
            </div>
          </div>

          {/* Clean Menu Navigation */}
          <nav className="flex items-center gap-2 bg-slate-100 p-1.5 rounded-xl border border-slate-200">
            <button
              onClick={() => setActiveTab("dashboard")}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all ${
                activeTab === "dashboard"
                  ? "bg-white text-slate-900 shadow-sm border border-slate-200"
                  : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/60"
              }`}
            >
              <TrendingUp className="h-3.5 w-3.5 text-amber-700" />
              Dashboard
            </button>

            <button
              onClick={() => setActiveTab("inventory")}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all ${
                activeTab === "inventory"
                  ? "bg-white text-slate-900 shadow-sm border border-slate-200"
                  : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/60"
              }`}
            >
              <Package className="h-3.5 w-3.5 text-slate-700" />
              Inventory Stock
              {lowStockItems.length > 0 && (
                <span className="ml-1 bg-amber-100 text-amber-800 text-[10px] px-1.5 py-0.2 rounded-full font-bold border border-amber-300">
                  {lowStockItems.length}
                </span>
              )}
            </button>

            <button
              onClick={() => setActiveTab("stockin")}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all ${
                activeTab === "stockin"
                  ? "bg-white text-slate-900 shadow-sm border border-slate-200"
                  : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/60"
              }`}
            >
              <ArrowDownLeft className="h-3.5 w-3.5 text-emerald-700" />
              Stock In Entry
            </button>

            <button
              onClick={() => setActiveTab("suppliers")}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all ${
                activeTab === "suppliers"
                  ? "bg-white text-slate-900 shadow-sm border border-slate-200"
                  : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/60"
              }`}
            >
              <Users className="h-3.5 w-3.5 text-blue-700" />
              Suppliers
            </button>
          </nav>

          <div className="flex items-center gap-3">
            <button
              onClick={fetchData}
              className="p-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs border border-slate-200 transition-colors"
              title="Refresh Data"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            </button>
            <button
              onClick={() => setShowAddAccessory(true)}
              className="flex items-center gap-1.5 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs rounded-lg shadow-sm transition-all"
            >
              <Plus className="h-4 w-4" />
              New Item
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-8 space-y-6">
        {/* Dashboard Tab */}
        {activeTab === "dashboard" && (
          <div className="space-y-6">
            {/* Clean Light Corporate Banner */}
            <div className="bg-white border border-slate-200 rounded-2xl p-8 shadow-sm relative overflow-hidden">
              <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 relative z-10">
                <div>
                  <span className="text-amber-800 text-xs font-bold tracking-widest uppercase mb-1 block">
                    Building Accessories Management System
                  </span>
                  <h1 className="text-2xl font-serif font-bold text-slate-900 tracking-tight">
                    Stock & Inventory Control
                  </h1>
                  <p className="text-slate-600 text-sm mt-1 max-w-2xl">
                    Digital system replacing manual paper inputting. Manage stock-in receipts, track inventory threshold alerts, and maintain supplier records cleanly.
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <button
                    onClick={() => setActiveTab("stockin")}
                    className="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs rounded-xl shadow-sm transition-all flex items-center gap-2"
                  >
                    <ArrowDownLeft className="h-4 w-4 text-emerald-400" />
                    Record Stock-In
                  </button>
                  <button
                    onClick={() => setActiveTab("inventory")}
                    className="px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 font-semibold text-xs rounded-xl shadow-xs transition-all"
                  >
                    View Catalog
                  </button>
                </div>
              </div>
            </div>

            {/* Metric Summary Cards */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-5">
              <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block">Total Items</span>
                  <span className="text-2xl font-bold text-slate-900 mt-1 block">{accessories.length}</span>
                  <span className="text-xs text-slate-500 mt-0.5 block">{totalStockItems.toLocaleString()} total units</span>
                </div>
                <div className="p-3 bg-slate-100 text-slate-700 rounded-lg">
                  <Package className="h-5 w-5" />
                </div>
              </div>

              <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block">Stock Valuation</span>
                  <span className="text-2xl font-bold text-slate-900 mt-1 block">
                    ${totalValuation.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                  <span className="text-xs text-slate-500 mt-0.5 block">Total inventory cost</span>
                </div>
                <div className="p-3 bg-amber-50 text-amber-800 rounded-lg">
                  <TrendingUp className="h-5 w-5" />
                </div>
              </div>

              <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block">Low Stock Alerts</span>
                  <span className="text-2xl font-bold text-rose-700 mt-1 block">{lowStockItems.length}</span>
                  <span className="text-xs text-slate-500 mt-0.5 block">Below reorder threshold</span>
                </div>
                <div className="p-3 bg-rose-50 text-rose-700 rounded-lg">
                  <AlertTriangle className="h-5 w-5" />
                </div>
              </div>

              <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block">Active Vendors</span>
                  <span className="text-2xl font-bold text-slate-900 mt-1 block">{suppliers.length}</span>
                  <span className="text-xs text-slate-500 mt-0.5 block">Registered suppliers</span>
                </div>
                <div className="p-3 bg-slate-100 text-slate-700 rounded-lg">
                  <Building2 className="h-5 w-5" />
                </div>
              </div>
            </div>

            {/* Low Stock Reorder Alerts Table */}
            {lowStockItems.length > 0 && (
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
                <div className="bg-amber-50/60 border-b border-amber-200/60 px-6 py-4 flex items-center justify-between">
                  <div className="flex items-center gap-2 text-amber-900 font-bold text-sm">
                    <AlertTriangle className="h-4 w-4 text-amber-700" />
                    Low Stock Reorder Warnings
                  </div>
                  <span className="text-xs text-amber-800 font-medium">Requires Supplier Purchase Order</span>
                </div>
                <table className="w-full text-left text-sm text-slate-700">
                  <thead className="bg-slate-50 text-xs text-slate-500 uppercase border-b border-slate-200">
                    <tr>
                      <th className="px-6 py-3 font-semibold">SKU</th>
                      <th className="px-6 py-3 font-semibold">Item Name</th>
                      <th className="px-6 py-3 font-semibold">Current Stock</th>
                      <th className="px-6 py-3 font-semibold">Reorder Threshold</th>
                      <th className="px-6 py-3 font-semibold">Location</th>
                      <th className="px-6 py-3 font-semibold text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {lowStockItems.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-50">
                        <td className="px-6 py-3.5 font-mono text-xs font-bold text-slate-900">{item.sku}</td>
                        <td className="px-6 py-3.5 font-medium text-slate-900">{item.name}</td>
                        <td className="px-6 py-3.5 text-rose-700 font-bold">
                          {item.quantity} <span className="text-xs text-slate-500 font-normal">{item.unit}</span>
                        </td>
                        <td className="px-6 py-3.5 text-slate-600">{item.minThreshold} {item.unit}</td>
                        <td className="px-6 py-3.5 text-slate-500 text-xs">{item.location || "-"}</td>
                        <td className="px-6 py-3.5 text-right">
                          <button
                            onClick={() => {
                              setStockInForm({
                                ...stockInForm,
                                items: [{ accessoryId: item.id, quantity: item.minThreshold * 2, unitCost: item.unitCost }],
                              });
                              setActiveTab("stockin");
                            }}
                            className="text-xs px-3 py-1.5 bg-slate-900 text-white hover:bg-slate-800 rounded font-medium shadow-xs transition-all"
                          >
                            Reorder Stock
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Recent Stock-In Delivery Receipts */}
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
              <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
                <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                  <ArrowDownLeft className="h-4 w-4 text-emerald-600" />
                  Recent Inward Delivery Receipts
                </h3>
              </div>
              <table className="w-full text-left text-sm text-slate-700">
                <thead className="bg-slate-50 text-xs text-slate-500 uppercase border-b border-slate-200">
                  <tr>
                    <th className="px-6 py-3 font-semibold">Invoice / Delivery #</th>
                    <th className="px-6 py-3 font-semibold">Supplier</th>
                    <th className="px-6 py-3 font-semibold">Date Received</th>
                    <th className="px-6 py-3 font-semibold">Line Items</th>
                    <th className="px-6 py-3 font-semibold text-right">Total Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {stockIns.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-6 py-6 text-center text-slate-400">
                        No delivery receipts recorded yet.
                      </td>
                    </tr>
                  ) : (
                    stockIns.slice(0, 5).map((stock) => (
                      <tr key={stock.id} className="hover:bg-slate-50">
                        <td className="px-6 py-3.5 font-mono text-xs font-bold text-slate-900">
                          {stock.referenceNumber}
                        </td>
                        <td className="px-6 py-3.5 font-medium text-slate-900">{stock.supplier?.name}</td>
                        <td className="px-6 py-3.5 text-slate-500 text-xs">
                          {new Date(stock.receivedDate).toLocaleDateString()}
                        </td>
                        <td className="px-6 py-3.5 text-slate-600 text-xs">
                          {stock.items?.length || 0} items
                        </td>
                        <td className="px-6 py-3.5 text-right font-bold text-emerald-700">
                          ${stock.totalCost.toFixed(2)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Tabular Inventory Stock View */}
        {activeTab === "inventory" && (
          <div className="space-y-4">
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="relative w-full sm:w-96">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search by SKU or item name..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-lg pl-9 pr-4 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-400/20 focus:border-slate-400"
                />
              </div>

              <div className="flex items-center gap-3 w-full sm:w-auto">
                <select
                  value={selectedCategory}
                  onChange={(e) => setSelectedCategory(e.target.value)}
                  className="bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-400/20"
                >
                  <option value="all">All Categories</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
              <table className="w-full text-left text-sm text-slate-700">
                <thead className="bg-slate-800 text-xs text-slate-200 uppercase">
                  <tr>
                    <th className="px-6 py-3.5 font-semibold">SKU</th>
                    <th className="px-6 py-3.5 font-semibold">Accessory Name</th>
                    <th className="px-6 py-3.5 font-semibold">Category</th>
                    <th className="px-6 py-3.5 font-semibold">Available Stock</th>
                    <th className="px-6 py-3.5 font-semibold">Unit Cost</th>
                    <th className="px-6 py-3.5 font-semibold">Storage Location</th>
                    <th className="px-6 py-3.5 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredAccessories.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-6 py-8 text-center text-slate-500">
                        No accessories found matching your filter criteria.
                      </td>
                    </tr>
                  ) : (
                    filteredAccessories.map((item) => {
                      const isLow = item.quantity <= item.minThreshold;
                      return (
                        <tr key={item.id} className="hover:bg-slate-50 transition-colors">
                          <td className="px-6 py-4 font-mono text-xs font-bold text-slate-900">{item.sku}</td>
                          <td className="px-6 py-4 font-medium text-slate-900">{item.name}</td>
                          <td className="px-6 py-4 text-xs text-slate-500">{item.category?.name || "-"}</td>
                          <td className="px-6 py-4 font-bold text-slate-900">
                            {item.quantity} <span className="text-xs font-normal text-slate-500">{item.unit}</span>
                          </td>
                          <td className="px-6 py-4 text-slate-700">${item.unitCost.toFixed(2)}</td>
                          <td className="px-6 py-4 text-xs text-slate-500">{item.location || "-"}</td>
                          <td className="px-6 py-4">
                            {isLow ? (
                              <span className="inline-flex items-center gap-1 bg-rose-50 text-rose-700 border border-rose-200 text-xs px-2.5 py-1 rounded font-semibold">
                                <AlertTriangle className="h-3 w-3" /> Low Stock
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs px-2.5 py-1 rounded font-semibold">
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

        {/* Tabular Stock In Entry Form */}
        {activeTab === "stockin" && (
          <div className="bg-white border border-slate-200 rounded-xl p-8 max-w-4xl shadow-xs space-y-6">
            <div className="border-b border-slate-200 pb-4">
              <h2 className="text-lg font-serif font-bold text-slate-900 flex items-center gap-2">
                <ArrowDownLeft className="h-5 w-5 text-emerald-600" />
                Inward Delivery Receipt Input (Stock-In)
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Enter details from the physical supplier invoice to automatically increase inventory stock counts.
              </p>
            </div>

            <form onSubmit={handleStockInSubmit} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5">
                    Delivery Note / Invoice Reference # *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. INV-2026-904"
                    value={stockInForm.referenceNumber}
                    onChange={(e) => setStockInForm({ ...stockInForm, referenceNumber: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3.5 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-400/20 focus:border-slate-400"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5">
                    Select Supplier *
                  </label>
                  <select
                    required
                    value={stockInForm.supplierId}
                    onChange={(e) => setStockInForm({ ...stockInForm, supplierId: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3.5 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-400/20 focus:border-slate-400"
                  >
                    <option value="">Choose Supplier</option>
                    {suppliers.map((sup) => (
                      <option key={sup.id} value={sup.id}>
                        {sup.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Line Items Table */}
              <div className="space-y-3 pt-4 border-t border-slate-200">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold text-slate-600 uppercase tracking-wider">
                    Accessories Line Items
                  </h3>
                  <button
                    type="button"
                    onClick={addStockInRow}
                    className="text-xs flex items-center gap-1 text-slate-800 hover:text-black font-semibold"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Row
                  </button>
                </div>

                <div className="space-y-3">
                  {stockInForm.items.map((row, idx) => (
                    <div key={idx} className="flex items-center gap-3 bg-slate-50 p-3 rounded-lg border border-slate-200">
                      <div className="flex-1">
                        <select
                          required
                          value={row.accessoryId}
                          onChange={(e) => updateStockInRow(idx, "accessoryId", e.target.value)}
                          className="w-full bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-400/20"
                        >
                          <option value="">Select Accessory Item</option>
                          {accessories.map((acc) => (
                            <option key={acc.id} value={acc.id}>
                              {acc.name} ({acc.sku}) - Current Stock: {acc.quantity} {acc.unit}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="w-32">
                        <input
                          type="number"
                          min="1"
                          required
                          placeholder="Qty"
                          value={row.quantity}
                          onChange={(e) => updateStockInRow(idx, "quantity", e.target.value)}
                          className="w-full bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-400/20"
                        />
                      </div>

                      <div className="w-36">
                        <input
                          type="number"
                          step="0.01"
                          required
                          placeholder="Unit Cost ($)"
                          value={row.unitCost}
                          onChange={(e) => updateStockInRow(idx, "unitCost", e.target.value)}
                          className="w-full bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-400/20"
                        />
                      </div>

                      {stockInForm.items.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeStockInRow(idx)}
                          className="text-rose-600 hover:text-rose-500 text-xs px-2"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5">
                  Receiving Remarks / Notes
                </label>
                <textarea
                  rows={2}
                  placeholder="Optional delivery notes..."
                  value={stockInForm.notes}
                  onChange={(e) => setStockInForm({ ...stockInForm, notes: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3.5 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-400/20"
                />
              </div>

              <div className="pt-4 border-t border-slate-200 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setActiveTab("inventory")}
                  className="px-4 py-2 bg-slate-100 text-slate-700 rounded-lg text-xs font-semibold hover:bg-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-6 py-2 bg-slate-900 hover:bg-slate-800 text-white font-medium rounded-lg text-xs shadow-xs"
                >
                  Save Delivery Receipt & Update Stock
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Tabular Suppliers Directory */}
        {activeTab === "suppliers" && (
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
            <table className="w-full text-left text-sm text-slate-700">
              <thead className="bg-slate-800 text-xs text-slate-200 uppercase">
                <tr>
                  <th className="px-6 py-3.5 font-semibold">Vendor / Supplier Name</th>
                  <th className="px-6 py-3.5 font-semibold">Contact Person</th>
                  <th className="px-6 py-3.5 font-semibold">Phone Number</th>
                  <th className="px-6 py-3.5 font-semibold">Email Address</th>
                  <th className="px-6 py-3.5 font-semibold">Address / Office</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {suppliers.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-6 py-6 text-center text-slate-400">
                      No suppliers registered yet.
                    </td>
                  </tr>
                ) : (
                  suppliers.map((sup) => (
                    <tr key={sup.id} className="hover:bg-slate-50">
                      <td className="px-6 py-4 font-bold text-slate-900">{sup.name}</td>
                      <td className="px-6 py-4 text-slate-700">{sup.contactPerson || "-"}</td>
                      <td className="px-6 py-4 text-slate-700 font-mono text-xs">{sup.phone || "-"}</td>
                      <td className="px-6 py-4 text-slate-600 text-xs">{sup.email || "-"}</td>
                      <td className="px-6 py-4 text-slate-500 text-xs">{sup.address || "-"}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </main>

      {/* Add New Item Modal */}
      {showAddAccessory && (
        <div className="fixed inset-0 bg-slate-950/40 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 max-w-lg w-full shadow-xl space-y-4">
            <h3 className="text-lg font-serif font-bold text-slate-900">Add New Accessory</h3>

            <form onSubmit={handleAddAccessorySubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">SKU *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. BOLT-M8-50"
                    value={newAccessory.sku}
                    onChange={(e) => setNewAccessory({ ...newAccessory, sku: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-1.5 text-sm text-slate-800 focus:outline-none focus:border-slate-400"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Category *</label>
                  <select
                    required
                    value={newAccessory.categoryId}
                    onChange={(e) => setNewAccessory({ ...newAccessory, categoryId: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-1.5 text-sm text-slate-800 focus:outline-none focus:border-slate-400"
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
                <label className="block text-xs font-semibold text-slate-600 mb-1">Item Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. M8 x 50mm Structural Bolt"
                  value={newAccessory.name}
                  onChange={(e) => setNewAccessory({ ...newAccessory, name: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-1.5 text-sm text-slate-800 focus:outline-none focus:border-slate-400"
                />
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Unit</label>
                  <input
                    type="text"
                    placeholder="pcs, box"
                    value={newAccessory.unit}
                    onChange={(e) => setNewAccessory({ ...newAccessory, unit: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-1.5 text-sm text-slate-800 focus:outline-none focus:border-slate-400"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Unit Cost ($)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={newAccessory.unitCost}
                    onChange={(e) => setNewAccessory({ ...newAccessory, unitCost: parseFloat(e.target.value) })}
                    className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-1.5 text-sm text-slate-800 focus:outline-none focus:border-slate-400"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Initial Qty</label>
                  <input
                    type="number"
                    value={newAccessory.quantity}
                    onChange={(e) => setNewAccessory({ ...newAccessory, quantity: parseInt(e.target.value) })}
                    className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-1.5 text-sm text-slate-800 focus:outline-none focus:border-slate-400"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Reorder Alert Level</label>
                  <input
                    type="number"
                    value={newAccessory.minThreshold}
                    onChange={(e) => setNewAccessory({ ...newAccessory, minThreshold: parseInt(e.target.value) })}
                    className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-1.5 text-sm text-slate-800 focus:outline-none focus:border-slate-400"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Shelf Location</label>
                  <input
                    type="text"
                    placeholder="e.g. Shelf A4"
                    value={newAccessory.location}
                    onChange={(e) => setNewAccessory({ ...newAccessory, location: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-1.5 text-sm text-slate-800 focus:outline-none focus:border-slate-400"
                  />
                </div>
              </div>

              <div className="pt-4 flex justify-end gap-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowAddAccessory(false)}
                  className="px-4 py-2 bg-slate-100 text-slate-700 text-xs font-semibold rounded-lg hover:bg-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-slate-900 text-white font-medium text-xs rounded-lg hover:bg-slate-800 shadow-xs"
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
