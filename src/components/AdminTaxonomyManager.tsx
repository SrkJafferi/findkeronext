"use client";

import { useMemo, useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  Edit3,
  MapPin,
  Plus,
  Search,
  SlidersHorizontal,
  Tags,
  Trash2,
  X,
} from "lucide-react";

export interface AdminCategory {
  id: string;
  parentId: string | null;
  name: string;
  shortName: string;
  description: string | null;
  gradientFrom: string;
  gradientTo: string;
  sortOrder: number;
  isActive: boolean;
  listingsCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface AdminCity {
  id: string;
  name: string;
  image: string | null;
  gradientFrom: string;
  gradientTo: string;
  sortOrder: number;
  isActive: boolean;
  listingsCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface AdminAttribute {
  id: string;
  categoryId: string;
  key: string;
  label: string;
  placeholder: string | null;
  inputType: "text" | "select";
  options: string[];
  sortOrder: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

interface AdminTaxonomyManagerProps {
  categories: AdminCategory[];
  cities: AdminCity[];
  attributes: AdminAttribute[];
  onChanged: () => Promise<void>;
  showToast: (message: string) => void;
}

type TabKey = "categories" | "cities" | "attributes";

const inputCls =
  "w-full border border-[#e6e8ee] rounded-xl px-3 py-2.5 text-sm outline-none focus:border-[#0f8a5f] bg-white";

const emptyCategoryForm = {
  editing: false,
  id: "",
  parentId: "",
  name: "",
  shortName: "",
  description: "",
  gradientFrom: "#0f8a5f",
  gradientTo: "#0b1a33",
  sortOrder: 500,
  isActive: true,
};

const emptyCityForm = {
  editing: false,
  id: "",
  name: "",
  image: "",
  gradientFrom: "#0f8a5f",
  gradientTo: "#0b1a33",
  sortOrder: 500,
  isActive: true,
};

const emptyAttributeForm = {
  editing: false,
  id: "",
  categoryId: "",
  key: "",
  label: "",
  placeholder: "",
  inputType: "text" as "text" | "select",
  options: "",
  sortOrder: 500,
  isActive: true,
};

export function AdminTaxonomyManager({
  categories,
  cities,
  attributes,
  onChanged,
  showToast,
}: AdminTaxonomyManagerProps) {
  const [tab, setTab] = useState<TabKey>("categories");
  const [busy, setBusy] = useState(false);

  const [catForm, setCatForm] = useState<typeof emptyCategoryForm | null>(null);
  const [cityForm, setCityForm] = useState<typeof emptyCityForm | null>(null);
  const [attrForm, setAttrForm] = useState<typeof emptyAttributeForm | null>(null);
  const [attrCategoryFilter, setAttrCategoryFilter] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [expandedCats, setExpandedCats] = useState<Set<string>>(new Set());
  const [catSearch, setCatSearch] = useState("");

  const categoryName = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of categories) map.set(c.id, c.name || c.shortName);
    return map;
  }, [categories]);

  const majorCategories = useMemo(
    () => categories.filter((c) => !c.parentId),
    [categories]
  );

  const subcategoriesByParent = useMemo(() => {
    const map = new Map<string, AdminCategory[]>();
    for (const c of categories) {
      if (!c.parentId) continue;
      const list = map.get(c.parentId) ?? [];
      list.push(c);
      map.set(c.parentId, list);
    }
    return map;
  }, [categories]);

  const subcategoryCount = categories.length - majorCategories.length;
  const catSearchTerm = catSearch.trim().toLowerCase();

  const filteredMajorCategories = useMemo(() => {
    if (!catSearchTerm) return majorCategories;
    return majorCategories.filter((major) => {
      if (
        major.name.toLowerCase().includes(catSearchTerm) ||
        major.id.toLowerCase().includes(catSearchTerm)
      ) {
        return true;
      }
      const subs = subcategoriesByParent.get(major.id) ?? [];
      return subs.some(
        (sub) =>
          sub.name.toLowerCase().includes(catSearchTerm) ||
          sub.id.toLowerCase().includes(catSearchTerm)
      );
    });
  }, [majorCategories, subcategoriesByParent, catSearchTerm]);

  function toggleExpanded(catId: string) {
    setExpandedCats((prev) => {
      const next = new Set(prev);
      if (next.has(catId)) next.delete(catId);
      else next.add(catId);
      return next;
    });
  }

  function startEditCategory(cat: AdminCategory) {
    setFormError(null);
    setCatForm({
      editing: true,
      id: cat.id,
      parentId: cat.parentId || "",
      name: cat.name,
      shortName: cat.shortName,
      description: cat.description || "",
      gradientFrom: cat.gradientFrom,
      gradientTo: cat.gradientTo,
      sortOrder: cat.sortOrder,
      isActive: cat.isActive,
    });
  }

  function openSubcategoryForm(parent: AdminCategory) {
    setFormError(null);
    const subs = subcategoriesByParent.get(parent.id) ?? [];
    setCatForm({
      ...emptyCategoryForm,
      parentId: parent.id,
      gradientFrom: parent.gradientFrom,
      gradientTo: parent.gradientTo,
      sortOrder: subs.length + 1,
    });
    setExpandedCats((prev) => new Set(prev).add(parent.id));
  }

  const filteredAttributes = useMemo(() => {
    return attrCategoryFilter
      ? attributes.filter((a) => a.categoryId === attrCategoryFilter)
      : attributes;
  }, [attributes, attrCategoryFilter]);

  async function request(url: string, init: RequestInit): Promise<boolean> {
    setBusy(true);
    setFormError(null);
    try {
      const res = await fetch(url, {
        ...init,
        headers: { "Content-Type": "application/json", ...(init.headers || {}) },
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        const message = typeof json.error === "string" ? json.error : "Request failed.";
        setFormError(message);
        showToast(message);
        return false;
      }
      showToast(typeof json.message === "string" ? json.message : "Saved.");
      await onChanged();
      return true;
    } catch {
      setFormError("Connection error. Please try again.");
      showToast("Connection error. Please try again.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function saveCategory(e: React.FormEvent) {
    e.preventDefault();
    if (!catForm) return;
    const isEdit = catForm.editing;
    const payload = {
      ...(isEdit ? {} : { id: catForm.id || undefined, parentId: catForm.parentId || null }),
      name: catForm.name,
      shortName: catForm.shortName.trim() || catForm.name.trim().slice(0, 60),
      description: catForm.description,
      gradientFrom: catForm.gradientFrom,
      gradientTo: catForm.gradientTo,
      sortOrder: catForm.sortOrder,
      isActive: catForm.isActive,
    };
    const ok = await request(
      isEdit ? `/api/admin/categories/${encodeURIComponent(catForm.id)}` : "/api/admin/categories",
      { method: isEdit ? "PATCH" : "POST", body: JSON.stringify(payload) }
    );
    if (ok) {
      if (catForm.parentId) {
        setExpandedCats((prev) => new Set(prev).add(catForm.parentId));
      }
      setCatForm(null);
    }
  }

  async function saveCity(e: React.FormEvent) {
    e.preventDefault();
    if (!cityForm) return;
    const isEdit = cityForm.editing;
    const payload = {
      ...(isEdit ? {} : { id: cityForm.id || undefined }),
      name: cityForm.name,
      image: cityForm.image,
      gradientFrom: cityForm.gradientFrom,
      gradientTo: cityForm.gradientTo,
      sortOrder: cityForm.sortOrder,
      isActive: cityForm.isActive,
    };
    const ok = await request(
      isEdit ? `/api/admin/cities/${encodeURIComponent(cityForm.id)}` : "/api/admin/cities",
      { method: isEdit ? "PATCH" : "POST", body: JSON.stringify(payload) }
    );
    if (ok) setCityForm(null);
  }

  async function saveAttribute(e: React.FormEvent) {
    e.preventDefault();
    if (!attrForm) return;
    const isEdit = attrForm.editing;
    const optionsList = attrForm.options
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
    const payload = {
      categoryId: attrForm.categoryId,
      key: attrForm.key,
      label: attrForm.label,
      placeholder: attrForm.placeholder,
      inputType: attrForm.inputType,
      options: optionsList,
      sortOrder: attrForm.sortOrder,
      isActive: attrForm.isActive,
    };
    const ok = await request(
      isEdit ? `/api/admin/attributes/${encodeURIComponent(attrForm.id)}` : "/api/admin/attributes",
      { method: isEdit ? "PATCH" : "POST", body: JSON.stringify(payload) }
    );
    if (ok) setAttrForm(null);
  }

  async function patchItem(url: string, body: Record<string, unknown>) {
    await request(url, { method: "PATCH", body: JSON.stringify(body) });
  }

  async function removeItem(url: string, label: string) {
    if (!window.confirm(`Delete ${label}? This cannot be undone.`)) return;
    await request(url, { method: "DELETE" });
  }

  function toggleCategoryActive(cat: AdminCategory) {
    void patchItem(`/api/admin/categories/${encodeURIComponent(cat.id)}`, { isActive: !cat.isActive });
  }
  function toggleCityActive(city: AdminCity) {
    void patchItem(`/api/admin/cities/${encodeURIComponent(city.id)}`, { isActive: !city.isActive });
  }
  function toggleAttributeActive(attr: AdminAttribute) {
    void patchItem(`/api/admin/attributes/${encodeURIComponent(attr.id)}`, { isActive: !attr.isActive });
  }

  const tabs: { key: TabKey; label: string; count: number; icon: React.ReactNode }[] = [
    { key: "categories", label: "Categories", count: categories.length, icon: <Tags className="w-4 h-4" /> },
    { key: "cities", label: "Cities", count: cities.length, icon: <MapPin className="w-4 h-4" /> },
    { key: "attributes", label: "Attributes", count: attributes.length, icon: <SlidersHorizontal className="w-4 h-4" /> },
  ];

  const errorBanner = formError ? (
    <div className="bg-[#fdecea] text-[#b42318] border border-[#f7c6c2] rounded-xl px-4 py-2.5 text-sm">
      {formError}
    </div>
  ) : null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0f1d36]">
            Categories, Cities &amp; Attributes
          </h1>
          <p className="text-sm text-[#6c7791]">
            Manage the {majorCategories.length} major categories &amp; {subcategoryCount} subcategories, cities and category-specific listing attributes.
          </p>
        </div>
      </div>

      <div className="inline-flex flex-wrap gap-1 bg-white border border-[#e6e8ee] rounded-xl p-1">
        {tabs.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => {
              setTab(item.key);
              setFormError(null);
            }}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition cursor-pointer ${
              tab === item.key ? "bg-[#0b1a33] text-white" : "text-[#3b4863] hover:bg-[#f7f8fb]"
            }`}
          >
            {item.icon}
            {item.label}
            <span
              className={`text-[11px] px-1.5 py-0.5 rounded-full ${
                tab === item.key ? "bg-white/15 text-white" : "bg-[#f4f6fa] text-[#6c7791]"
              }`}
            >
              {item.count}
            </span>
          </button>
        ))}
      </div>

      {errorBanner}

      {/* CATEGORIES */}
      {tab === "categories" && (
        <div className="space-y-4">
          <div className="grid sm:grid-cols-3 gap-3">
            <div className="bg-white border border-[#e6e8ee] rounded-2xl p-4">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#6c7791]">Major Categories</span>
              <b className="block font-display text-2xl font-extrabold text-[#0f1d36] mt-0.5">{majorCategories.length}</b>
            </div>
            <div className="bg-white border border-[#e6e8ee] rounded-2xl p-4">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#6c7791]">Subcategories</span>
              <b className="block font-display text-2xl font-extrabold text-[#0f1d36] mt-0.5">{subcategoryCount}</b>
            </div>
            <div className="bg-white border border-[#e6e8ee] rounded-2xl p-4">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#6c7791]">Total Categories</span>
              <b className="block font-display text-2xl font-extrabold text-[#0f8a5f] mt-0.5">{categories.length}</b>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[220px] max-w-md">
              <Search className="w-4 h-4 text-[#6c7791] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                value={catSearch}
                onChange={(e) => setCatSearch(e.target.value)}
                placeholder="Search major categories or subcategories…"
                aria-label="Search categories"
                className={`${inputCls} pl-9`}
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setExpandedCats(new Set(majorCategories.map((c) => c.id)))}
                className="border border-[#e6e8ee] bg-white hover:border-[#0f8a5f] px-3 py-2.5 rounded-xl text-xs font-bold cursor-pointer"
              >
                Expand all
              </button>
              <button
                type="button"
                onClick={() => setExpandedCats(new Set())}
                className="border border-[#e6e8ee] bg-white hover:border-[#0f8a5f] px-3 py-2.5 rounded-xl text-xs font-bold cursor-pointer"
              >
                Collapse all
              </button>
              <button
                type="button"
                onClick={() => {
                  setFormError(null);
                  setCatForm({ ...emptyCategoryForm });
                }}
                className="inline-flex items-center gap-2 bg-[#0f8a5f] hover:bg-[#0a6b49] text-white font-bold px-4 py-2.5 rounded-xl text-sm cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Add Category
              </button>
            </div>
          </div>

          {catForm && (
            <form onSubmit={saveCategory} className="bg-white border border-[#e6e8ee] rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-bold text-[#0f1d36]">
                    {catForm.editing
                      ? `${catForm.parentId ? "Edit Subcategory" : "Edit Category"}: ${catForm.id}`
                      : catForm.parentId
                        ? `New Subcategory in ${categoryName.get(catForm.parentId) ?? catForm.parentId}`
                        : "New Major Category"}
                  </h2>
                  {catForm.editing && catForm.parentId && (
                    <p className="text-xs text-[#6c7791] mt-0.5">
                      Subcategory of {categoryName.get(catForm.parentId) ?? catForm.parentId}
                    </p>
                  )}
                </div>
                <button type="button" onClick={() => setCatForm(null)} className="p-1.5 text-[#6c7791] hover:text-[#0f1d36] cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {!catForm.editing && (
                  <div>
                    <label className="block text-xs font-semibold text-[#3b4863] mb-1.5">Parent Category</label>
                    <select
                      value={catForm.parentId}
                      onChange={(e) => {
                        const parentId = e.target.value;
                        const parent = majorCategories.find((c) => c.id === parentId);
                        setCatForm({
                          ...catForm,
                          parentId,
                          gradientFrom: parent?.gradientFrom ?? catForm.gradientFrom,
                          gradientTo: parent?.gradientTo ?? catForm.gradientTo,
                        });
                      }}
                      className={inputCls}
                    >
                      <option value="">None — Major Category</option>
                      {majorCategories.map((major) => (
                        <option key={major.id} value={major.id}>
                          {major.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                {!catForm.editing && (
                  <div>
                    <label className="block text-xs font-semibold text-[#3b4863] mb-1.5">Slug ID (optional)</label>
                    <input
                      value={catForm.id}
                      onChange={(e) => setCatForm({ ...catForm, id: e.target.value })}
                      placeholder={catForm.parentId ? "auto from parent + name" : "auto from name"}
                      className={inputCls}
                    />
                  </div>
                )}
                <div>
                  <label className="block text-xs font-semibold text-[#3b4863] mb-1.5">
                    {catForm.parentId ? "Subcategory Name *" : "Category Name *"}
                  </label>
                  <input
                    required
                    value={catForm.name}
                    onChange={(e) => setCatForm({ ...catForm, name: e.target.value })}
                    placeholder={catForm.parentId ? "e.g. Offset Printing" : "e.g. Real Estate & Property"}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#3b4863] mb-1.5">Short Name</label>
                  <input
                    value={catForm.shortName}
                    onChange={(e) => setCatForm({ ...catForm, shortName: e.target.value })}
                    placeholder="Shown on cards & chips (defaults to name)"
                    className={inputCls}
                  />
                </div>
                <div className="sm:col-span-2 lg:col-span-3">
                  <label className="block text-xs font-semibold text-[#3b4863] mb-1.5">Description</label>
                  <input
                    value={catForm.description}
                    onChange={(e) => setCatForm({ ...catForm, description: e.target.value })}
                    placeholder="Short description shown on the homepage category card"
                    className={inputCls}
                  />
                </div>
                {!catForm.parentId && (
                  <>
                    <div>
                      <label className="block text-xs font-semibold text-[#3b4863] mb-1.5">Gradient From</label>
                      <div className="flex items-center gap-2">
                        <input type="color" value={catForm.gradientFrom} onChange={(e) => setCatForm({ ...catForm, gradientFrom: e.target.value })} className="w-10 h-10 rounded-lg border border-[#e6e8ee] cursor-pointer" />
                        <input value={catForm.gradientFrom} onChange={(e) => setCatForm({ ...catForm, gradientFrom: e.target.value })} className={inputCls} />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#3b4863] mb-1.5">Gradient To</label>
                      <div className="flex items-center gap-2">
                        <input type="color" value={catForm.gradientTo} onChange={(e) => setCatForm({ ...catForm, gradientTo: e.target.value })} className="w-10 h-10 rounded-lg border border-[#e6e8ee] cursor-pointer" />
                        <input value={catForm.gradientTo} onChange={(e) => setCatForm({ ...catForm, gradientTo: e.target.value })} className={inputCls} />
                      </div>
                    </div>
                  </>
                )}
                <div>
                  <label className="block text-xs font-semibold text-[#3b4863] mb-1.5">Sort Order</label>
                  <input
                    type="number"
                    value={catForm.sortOrder}
                    onChange={(e) => setCatForm({ ...catForm, sortOrder: Number(e.target.value) || 0 })}
                    className={inputCls}
                  />
                </div>
              </div>
              {catForm.parentId && (
                <p className="text-xs text-[#6c7791]">
                  Subcategories inherit the gradient colors of their parent major category.
                </p>
              )}
              <label className="inline-flex items-center gap-2 text-sm font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={catForm.isActive}
                  onChange={(e) => setCatForm({ ...catForm, isActive: e.target.checked })}
                  className="w-4 h-4 accent-[#0f8a5f]"
                />
                Active on marketplace
              </label>
              <div className="flex gap-2">
                <button type="submit" disabled={busy} className="bg-[#0f8a5f] hover:bg-[#0a6b49] disabled:opacity-60 text-white font-bold px-4 py-2.5 rounded-xl text-sm cursor-pointer">
                  {busy ? "Saving…" : catForm.parentId ? "Save Subcategory" : "Save Category"}
                </button>
                <button type="button" onClick={() => setCatForm(null)} className="border border-[#e6e8ee] px-4 py-2.5 rounded-xl text-sm font-semibold cursor-pointer">
                  Cancel
                </button>
              </div>
            </form>
          )}

          <div className="space-y-3">
            {filteredMajorCategories.length === 0 ? (
              <div className="bg-white border border-dashed border-[#c5cad6] rounded-2xl p-10 text-center text-sm text-[#6c7791]">
                No categories match your search.
              </div>
            ) : (
              filteredMajorCategories.map((cat) => {
                const subs = subcategoriesByParent.get(cat.id) ?? [];
                const majorMatches =
                  !catSearchTerm ||
                  cat.name.toLowerCase().includes(catSearchTerm) ||
                  cat.id.toLowerCase().includes(catSearchTerm);
                const visibleSubs =
                  !catSearchTerm || majorMatches
                    ? subs
                    : subs.filter(
                        (sub) =>
                          sub.name.toLowerCase().includes(catSearchTerm) ||
                          sub.id.toLowerCase().includes(catSearchTerm)
                      );
                const isExpanded = expandedCats.has(cat.id) || Boolean(catSearchTerm);
                return (
                  <div key={cat.id} className="bg-white border border-[#e6e8ee] rounded-2xl overflow-hidden">
                    <div className="flex flex-wrap items-center gap-3 px-4 py-3.5">
                      <button
                        type="button"
                        onClick={() => toggleExpanded(cat.id)}
                        aria-label={`Toggle subcategories of ${cat.name}`}
                        className="p-1.5 rounded-lg border border-[#e6e8ee] hover:border-[#0f8a5f] cursor-pointer"
                      >
                        {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                      </button>
                      <span
                        className="w-9 h-9 rounded-xl shrink-0"
                        style={{ background: `linear-gradient(135deg, ${cat.gradientFrom}, ${cat.gradientTo})` }}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <b className="text-[#0f1d36]">{cat.name}</b>
                          <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-[#eef2ff] text-[#4338ca]">
                            {subs.length} subcategories
                          </span>
                          <span className={`text-[10px] font-extrabold uppercase px-2.5 py-1 rounded-full ${cat.isActive ? "bg-[#e8f6ef] text-[#0a6b49]" : "bg-[#fdecea] text-[#d92d20]"}`}>
                            {cat.isActive ? "Active" : "Hidden"}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-[#6c7791] mt-0.5">
                          <span>{cat.shortName}</span>
                          <code className="text-[11px] bg-[#f4f6fa] px-1.5 py-0.5 rounded-md">{cat.id}</code>
                          <span>{cat.listingsCount} {cat.listingsCount === 1 ? "listing" : "listings"}</span>
                          <span>Order {cat.sortOrder}</span>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => openSubcategoryForm(cat)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#e6e8ee] hover:border-[#0f8a5f] text-xs font-bold cursor-pointer"
                          title="Add subcategory"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Add Sub
                        </button>
                        <button
                          type="button"
                          onClick={() => startEditCategory(cat)}
                          className="p-2 rounded-lg border border-[#e6e8ee] hover:border-[#0f8a5f] cursor-pointer"
                          title="Edit"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleCategoryActive(cat)}
                          className="px-2.5 py-1.5 rounded-lg border border-[#e6e8ee] hover:border-[#0f8a5f] text-xs font-bold cursor-pointer"
                        >
                          {cat.isActive ? "Hide" : "Activate"}
                        </button>
                        <button
                          type="button"
                          onClick={() => removeItem(`/api/admin/categories/${encodeURIComponent(cat.id)}`, `category "${cat.name}"${subs.length > 0 ? ` and its ${subs.length} subcategories` : ""}`)}
                          className="p-2 rounded-lg border border-[#e6e8ee] hover:border-[#d92d20] text-[#d92d20] cursor-pointer"
                          title="Delete"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="border-t border-[#e6e8ee] bg-[#fafbfc] px-4 py-3">
                        {visibleSubs.length === 0 ? (
                          <p className="text-xs text-[#6c7791] px-2 py-3">
                            No subcategories yet. Use &quot;Add Sub&quot; to create one.
                          </p>
                        ) : (
                          <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                              <thead className="text-[11px] uppercase text-[#6c7791]">
                                <tr>
                                  <th className="text-left px-3 py-2 font-bold">Subcategory</th>
                                  <th className="text-left px-3 py-2 font-bold">Slug</th>
                                  <th className="text-left px-3 py-2 font-bold">Listings</th>
                                  <th className="text-left px-3 py-2 font-bold">Order</th>
                                  <th className="text-left px-3 py-2 font-bold">Status</th>
                                  <th className="text-right px-3 py-2 font-bold">Actions</th>
                                </tr>
                              </thead>
                              <tbody>
                                {visibleSubs.map((sub) => (
                                  <tr key={sub.id} className="border-t border-[#e6e8ee]">
                                    <td className="px-3 py-2.5">
                                      <b className="text-[#0f1d36] font-semibold">{sub.name}</b>
                                    </td>
                                    <td className="px-3 py-2.5">
                                      <code className="text-[11px] bg-white border border-[#e6e8ee] px-2 py-1 rounded-md">{sub.id}</code>
                                    </td>
                                    <td className="px-3 py-2.5 font-semibold">{sub.listingsCount}</td>
                                    <td className="px-3 py-2.5">{sub.sortOrder}</td>
                                    <td className="px-3 py-2.5">
                                      <span className={`text-[10px] font-extrabold uppercase px-2.5 py-1 rounded-full ${sub.isActive ? "bg-[#e8f6ef] text-[#0a6b49]" : "bg-[#fdecea] text-[#d92d20]"}`}>
                                        {sub.isActive ? "Active" : "Hidden"}
                                      </span>
                                    </td>
                                    <td className="px-3 py-2.5">
                                      <div className="flex items-center justify-end gap-1.5">
                                        <button
                                          type="button"
                                          onClick={() => startEditCategory(sub)}
                                          className="p-2 rounded-lg border border-[#e6e8ee] hover:border-[#0f8a5f] cursor-pointer"
                                          title="Edit"
                                        >
                                          <Edit3 className="w-3.5 h-3.5" />
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => toggleCategoryActive(sub)}
                                          className="px-2.5 py-1.5 rounded-lg border border-[#e6e8ee] hover:border-[#0f8a5f] text-xs font-bold cursor-pointer"
                                        >
                                          {sub.isActive ? "Hide" : "Activate"}
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => removeItem(`/api/admin/categories/${encodeURIComponent(sub.id)}`, `subcategory "${sub.name}"`)}
                                          className="p-2 rounded-lg border border-[#e6e8ee] hover:border-[#d92d20] text-[#d92d20] cursor-pointer"
                                          title="Delete"
                                        >
                                          <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                      </div>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* CITIES */}
      {tab === "cities" && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => {
                setFormError(null);
                setCityForm({ ...emptyCityForm });
              }}
              className="inline-flex items-center gap-2 bg-[#0f8a5f] hover:bg-[#0a6b49] text-white font-bold px-4 py-2.5 rounded-xl text-sm cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Add City
            </button>
          </div>

          {cityForm && (
            <form onSubmit={saveCity} className="bg-white border border-[#e6e8ee] rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-bold text-[#0f1d36]">
                  {cityForm.editing ? `Edit City: ${cityForm.name}` : "New City"}
                </h2>
                <button type="button" onClick={() => setCityForm(null)} className="p-1.5 text-[#6c7791] hover:text-[#0f1d36] cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {!cityForm.editing && (
                  <div>
                    <label className="block text-xs font-semibold text-[#3b4863] mb-1.5">Slug ID (optional)</label>
                    <input
                      value={cityForm.id}
                      onChange={(e) => setCityForm({ ...cityForm, id: e.target.value })}
                      placeholder="auto from name"
                      className={inputCls}
                    />
                  </div>
                )}
                <div>
                  <label className="block text-xs font-semibold text-[#3b4863] mb-1.5">City Name *</label>
                  <input
                    required
                    value={cityForm.name}
                    onChange={(e) => setCityForm({ ...cityForm, name: e.target.value })}
                    placeholder="e.g. Sialkot"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#3b4863] mb-1.5">Cover Image URL</label>
                  <input
                    value={cityForm.image}
                    onChange={(e) => setCityForm({ ...cityForm, image: e.target.value })}
                    placeholder="/demo-cities/karachi.jpg or https://…"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#3b4863] mb-1.5">Gradient From</label>
                  <div className="flex items-center gap-2">
                    <input type="color" value={cityForm.gradientFrom} onChange={(e) => setCityForm({ ...cityForm, gradientFrom: e.target.value })} className="w-10 h-10 rounded-lg border border-[#e6e8ee] cursor-pointer" />
                    <input value={cityForm.gradientFrom} onChange={(e) => setCityForm({ ...cityForm, gradientFrom: e.target.value })} className={inputCls} />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#3b4863] mb-1.5">Gradient To</label>
                  <div className="flex items-center gap-2">
                    <input type="color" value={cityForm.gradientTo} onChange={(e) => setCityForm({ ...cityForm, gradientTo: e.target.value })} className="w-10 h-10 rounded-lg border border-[#e6e8ee] cursor-pointer" />
                    <input value={cityForm.gradientTo} onChange={(e) => setCityForm({ ...cityForm, gradientTo: e.target.value })} className={inputCls} />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#3b4863] mb-1.5">Sort Order</label>
                  <input
                    type="number"
                    value={cityForm.sortOrder}
                    onChange={(e) => setCityForm({ ...cityForm, sortOrder: Number(e.target.value) || 0 })}
                    className={inputCls}
                  />
                </div>
              </div>
              <label className="inline-flex items-center gap-2 text-sm font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={cityForm.isActive}
                  onChange={(e) => setCityForm({ ...cityForm, isActive: e.target.checked })}
                  className="w-4 h-4 accent-[#0f8a5f]"
                />
                Active on marketplace
              </label>
              <div className="flex gap-2">
                <button type="submit" disabled={busy} className="bg-[#0f8a5f] hover:bg-[#0a6b49] disabled:opacity-60 text-white font-bold px-4 py-2.5 rounded-xl text-sm cursor-pointer">
                  {busy ? "Saving…" : "Save City"}
                </button>
                <button type="button" onClick={() => setCityForm(null)} className="border border-[#e6e8ee] px-4 py-2.5 rounded-xl text-sm font-semibold cursor-pointer">
                  Cancel
                </button>
              </div>
            </form>
          )}

          <div className="bg-white border border-[#e6e8ee] rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-[#f7f8fb] text-xs uppercase text-[#6c7791]">
                  <tr>
                    <th className="text-left px-4 py-3">City</th>
                    <th className="text-left px-4 py-3">Slug</th>
                    <th className="text-left px-4 py-3">Listings</th>
                    <th className="text-left px-4 py-3">Order</th>
                    <th className="text-left px-4 py-3">Status</th>
                    <th className="text-right px-4 py-3">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {cities.map((city) => (
                    <tr key={city.id} className="border-t border-[#e6e8ee]">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <span className="w-8 h-8 rounded-lg shrink-0" style={{ background: `linear-gradient(135deg, ${city.gradientFrom}, ${city.gradientTo})` }} />
                          <b className="text-[#0f1d36]">{city.name}</b>
                        </div>
                      </td>
                      <td className="px-4 py-3"><code className="text-xs bg-[#f4f6fa] px-2 py-1 rounded-md">{city.id}</code></td>
                      <td className="px-4 py-3 font-semibold">{city.listingsCount}</td>
                      <td className="px-4 py-3">{city.sortOrder}</td>
                      <td className="px-4 py-3">
                        <span className={`text-[10px] font-extrabold uppercase px-2.5 py-1 rounded-full ${city.isActive ? "bg-[#e8f6ef] text-[#0a6b49]" : "bg-[#fdecea] text-[#d92d20]"}`}>
                          {city.isActive ? "Active" : "Hidden"}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setFormError(null);
                              setCityForm({
                                editing: true,
                                id: city.id,
                                name: city.name,
                                image: city.image || "",
                                gradientFrom: city.gradientFrom,
                                gradientTo: city.gradientTo,
                                sortOrder: city.sortOrder,
                                isActive: city.isActive,
                              });
                            }}
                            className="p-2 rounded-lg border border-[#e6e8ee] hover:border-[#0f8a5f] cursor-pointer"
                            title="Edit"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleCityActive(city)}
                            className="px-2.5 py-1.5 rounded-lg border border-[#e6e8ee] hover:border-[#0f8a5f] text-xs font-bold cursor-pointer"
                          >
                            {city.isActive ? "Hide" : "Activate"}
                          </button>
                          <button
                            type="button"
                            onClick={() => removeItem(`/api/admin/cities/${encodeURIComponent(city.id)}`, `city "${city.name}"`)}
                            className="p-2 rounded-lg border border-[#e6e8ee] hover:border-[#d92d20] text-[#d92d20] cursor-pointer"
                            title="Delete"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ATTRIBUTES */}
      {tab === "attributes" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3 justify-between">
            <select
              value={attrCategoryFilter}
              onChange={(e) => setAttrCategoryFilter(e.target.value)}
              aria-label="Filter attributes by category"
              className="border border-[#e6e8ee] rounded-xl px-3 py-2.5 text-sm bg-white outline-none focus:border-[#0f8a5f]"
            >
              <option value="">All categories</option>
              <optgroup label="Major Categories">
                {majorCategories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Subcategories">
                {categories
                  .filter((cat) => cat.parentId)
                  .map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {categoryName.get(cat.parentId || "") ?? ""} — {cat.name}
                    </option>
                  ))}
              </optgroup>
            </select>
            <button
              type="button"
              onClick={() => {
                setFormError(null);
                setAttrForm({
                  ...emptyAttributeForm,
                  categoryId: attrCategoryFilter || categories[0]?.id || "",
                });
              }}
              className="inline-flex items-center gap-2 bg-[#0f8a5f] hover:bg-[#0a6b49] text-white font-bold px-4 py-2.5 rounded-xl text-sm cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Add Attribute
            </button>
          </div>

          {attrForm && (
            <form onSubmit={saveAttribute} className="bg-white border border-[#e6e8ee] rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-bold text-[#0f1d36]">
                  {attrForm.editing ? `Edit Attribute: ${attrForm.label}` : "New Attribute"}
                </h2>
                <button type="button" onClick={() => setAttrForm(null)} className="p-1.5 text-[#6c7791] hover:text-[#0f1d36] cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#3b4863] mb-1.5">Category *</label>
                  <select
                    required
                    disabled={attrForm.editing}
                    value={attrForm.categoryId}
                    onChange={(e) => setAttrForm({ ...attrForm, categoryId: e.target.value })}
                    className={`${inputCls} disabled:bg-[#f7f8fb] disabled:text-[#6c7791]`}
                  >
                    <option value="">Select category</option>
                    <optgroup label="Major Categories">
                      {majorCategories.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.name}
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label="Subcategories">
                      {categories
                        .filter((cat) => cat.parentId)
                        .map((cat) => (
                          <option key={cat.id} value={cat.id}>
                            {categoryName.get(cat.parentId || "") ?? ""} — {cat.name}
                          </option>
                        ))}
                    </optgroup>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#3b4863] mb-1.5">Label *</label>
                  <input
                    required
                    value={attrForm.label}
                    onChange={(e) => setAttrForm({ ...attrForm, label: e.target.value })}
                    placeholder="e.g. Warranty"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#3b4863] mb-1.5">
                    Key {attrForm.editing ? "" : "*"}
                  </label>
                  <input
                    required={!attrForm.editing}
                    disabled={attrForm.editing}
                    value={attrForm.key}
                    onChange={(e) => setAttrForm({ ...attrForm, key: e.target.value })}
                    placeholder="e.g. warranty"
                    className={`${inputCls} disabled:bg-[#f7f8fb] disabled:text-[#6c7791]`}
                  />
                  <p className="text-[11px] text-[#6c7791] mt-1">Used in saved listing data. Lowercase letters, numbers and _.</p>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#3b4863] mb-1.5">Input Type</label>
                  <select
                    value={attrForm.inputType}
                    onChange={(e) => setAttrForm({ ...attrForm, inputType: e.target.value as "text" | "select" })}
                    className={inputCls}
                  >
                    <option value="text">Free text</option>
                    <option value="select">Dropdown (options)</option>
                  </select>
                </div>
                <div className="sm:col-span-2 grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#3b4863] mb-1.5">Placeholder</label>
                    <input
                      value={attrForm.placeholder}
                      onChange={(e) => setAttrForm({ ...attrForm, placeholder: e.target.value })}
                      placeholder="Hint shown inside the field"
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#3b4863] mb-1.5">Sort Order</label>
                    <input
                      type="number"
                      value={attrForm.sortOrder}
                      onChange={(e) => setAttrForm({ ...attrForm, sortOrder: Number(e.target.value) || 0 })}
                      className={inputCls}
                    />
                  </div>
                </div>
                {attrForm.inputType === "select" && (
                  <div className="sm:col-span-2 lg:col-span-3">
                    <label className="block text-xs font-semibold text-[#3b4863] mb-1.5">Options (comma separated)</label>
                    <input
                      value={attrForm.options}
                      onChange={(e) => setAttrForm({ ...attrForm, options: e.target.value })}
                      placeholder="PTA Approved, Non-PTA, Patch Only"
                      className={inputCls}
                    />
                  </div>
                )}
              </div>
              <label className="inline-flex items-center gap-2 text-sm font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={attrForm.isActive}
                  onChange={(e) => setAttrForm({ ...attrForm, isActive: e.target.checked })}
                  className="w-4 h-4 accent-[#0f8a5f]"
                />
                Active for new listings
              </label>
              <div className="flex gap-2">
                <button type="submit" disabled={busy} className="bg-[#0f8a5f] hover:bg-[#0a6b49] disabled:opacity-60 text-white font-bold px-4 py-2.5 rounded-xl text-sm cursor-pointer">
                  {busy ? "Saving…" : "Save Attribute"}
                </button>
                <button type="button" onClick={() => setAttrForm(null)} className="border border-[#e6e8ee] px-4 py-2.5 rounded-xl text-sm font-semibold cursor-pointer">
                  Cancel
                </button>
              </div>
            </form>
          )}

          {filteredAttributes.length === 0 ? (
            <div className="bg-white border border-dashed border-[#c5cad6] rounded-2xl p-10 text-center text-sm text-[#6c7791]">
              No attributes for this selection yet.
            </div>
          ) : (
            <div className="bg-white border border-[#e6e8ee] rounded-2xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-[#f7f8fb] text-xs uppercase text-[#6c7791]">
                    <tr>
                      <th className="text-left px-4 py-3">Attribute</th>
                      <th className="text-left px-4 py-3">Category</th>
                      <th className="text-left px-4 py-3">Type</th>
                      <th className="text-left px-4 py-3">Order</th>
                      <th className="text-left px-4 py-3">Status</th>
                      <th className="text-right px-4 py-3">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredAttributes.map((attr) => (
                      <tr key={attr.id} className="border-t border-[#e6e8ee]">
                        <td className="px-4 py-3">
                          <b className="block text-[#0f1d36]">{attr.label}</b>
                          <span className="text-xs text-[#6c7791]">
                            key: <code className="bg-[#f4f6fa] px-1.5 py-0.5 rounded">{attr.key}</code>
                            {attr.placeholder ? ` · ${attr.placeholder}` : ""}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <span className="text-xs font-semibold bg-[#f4f6fa] px-2 py-1 rounded-md">
                            {categoryName.get(attr.categoryId) || attr.categoryId}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          {attr.inputType === "select" ? (
                            <span className="text-xs text-[#3b4863]">
                              Dropdown · {attr.options.length} option{attr.options.length === 1 ? "" : "s"}
                            </span>
                          ) : (
                            <span className="text-xs text-[#3b4863]">Free text</span>
                          )}
                        </td>
                        <td className="px-4 py-3">{attr.sortOrder}</td>
                        <td className="px-4 py-3">
                          <span className={`text-[10px] font-extrabold uppercase px-2.5 py-1 rounded-full ${attr.isActive ? "bg-[#e8f6ef] text-[#0a6b49]" : "bg-[#fdecea] text-[#d92d20]"}`}>
                            {attr.isActive ? "Active" : "Hidden"}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setFormError(null);
                                setAttrForm({
                                  editing: true,
                                  id: attr.id,
                                  categoryId: attr.categoryId,
                                  key: attr.key,
                                  label: attr.label,
                                  placeholder: attr.placeholder || "",
                                  inputType: attr.inputType,
                                  options: attr.options.join(", "),
                                  sortOrder: attr.sortOrder,
                                  isActive: attr.isActive,
                                });
                              }}
                              className="p-2 rounded-lg border border-[#e6e8ee] hover:border-[#0f8a5f] cursor-pointer"
                              title="Edit"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleAttributeActive(attr)}
                              className="px-2.5 py-1.5 rounded-lg border border-[#e6e8ee] hover:border-[#0f8a5f] text-xs font-bold cursor-pointer"
                            >
                              {attr.isActive ? "Hide" : "Activate"}
                            </button>
                            <button
                              type="button"
                              onClick={() => removeItem(`/api/admin/attributes/${encodeURIComponent(attr.id)}`, `attribute "${attr.label}"`)}
                              className="p-2 rounded-lg border border-[#e6e8ee] hover:border-[#d92d20] text-[#d92d20] cursor-pointer"
                              title="Delete"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
