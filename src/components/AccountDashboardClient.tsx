"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  BarChart3,
  Check,
  Copy,
  Crown,
  Edit3,
  ExternalLink,
  FileText,
  HandCoins,
  Heart,
  ImagePlus,
  Landmark,
  Lock,
  Megaphone,
  MessageCircle,
  MessageSquareText,
  Package,
  PackageCheck,
  PanelLeftClose,
  PanelLeftOpen,
  Phone,
  Plus,
  Receipt,
  RefreshCw,
  Sparkles,
  Store,
  Trash2,
  Upload,
  User,
  X,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { ModernSelect } from "@/components/ModernSelect";
import type { SessionUser } from "@/lib/auth";
import { getCategoryAttributes } from "@/lib/attributes";
import {
  ADDONS,
  CATEGORIES,
  CITIES,
  PACKAGES,
  PAYMENT_ACCOUNTS,
  formatRs,
  getAddon,
  getCategory,
  timeAgo,
  toWhatsAppNumber,
  type AddonId,
  type BillingCycle,
  type PackageTier,
} from "@/lib/constants";
import type { PublicListing } from "@/lib/listings";

interface ContactedItem {
  leadId: string;
  listingId: string;
  title: string;
  category: string;
  city: string;
  area: string | null;
  price: number | null;
  unit: string | null;
  phone: string | null;
  maskedPhone: string;
  packageTier: string;
  sellerName: string;
  actionType: string;
  buyerNote: string | null;
  offerAmount: number | null;
  offerStatus: string;
  counterAmount: number | null;
  offerRespondedAt: string | null;
  createdAt: string;
  lastInteractionAt: string;
}

interface SellerLeadItem {
  id: string;
  listingId: string;
  listingTitle: string;
  listingPrice: number | null;
  listingUnit: string | null;
  buyerName: string;
  buyerPhone: string;
  buyerEmail: string;
  actionType: string;
  buyerNote: string | null;
  offerAmount: number | null;
  offerStatus: string;
  counterAmount: number | null;
  offerRespondedAt: string | null;
  leadStatus: string;
  revealCount: number;
  createdAt: string;
  lastInteractionAt: string;
}

interface PackageRequestRow {
  id: string;
  requested_tier: PackageTier;
  billing_cycle: string;
  payment_method: string | null;
  payment_reference: string | null;
  receipt_url: string | null;
  notes: string | null;
  status: "pending" | "approved" | "rejected";
  created_at: string;
}

interface SellerAnalytics {
  totalLeads: number;
  totalReveals: number;
  totalOffers: number;
  totalViews: number;
  totalSaves: number;
  byListing: Array<{
    id: string;
    title: string;
    viewsCount: number;
    savesCount: number;
    leadsCount: number;
    revealsCount: number;
    offersCount: number;
  }>;
}

interface InvoiceRow {
  id: string;
  invoiceNo: string;
  packageTier: PackageTier;
  billingCycle: string;
  amount: number;
  paymentMethod: string | null;
  paymentReference: string | null;
  periodStart: string;
  periodEnd: string;
  status: string;
  createdAt: string;
}

interface AddonOrderRow {
  id: string;
  listingId: string;
  listingTitle: string;
  addonId: string;
  amount: number;
  paymentMethod: string | null;
  paymentReference: string | null;
  receiptUrl: string | null;
  notes: string | null;
  status: string;
  createdAt: string;
}

interface SavedSearchItem {
  id: string;
  label: string;
  query: Record<string, unknown>;
  createdAt: string;
}

interface OverviewResponse {
  user: SessionUser;
  myListings: PublicListing[];
  savedListings: PublicListing[];
  savedSearches: SavedSearchItem[];
  contactedListings: ContactedItem[];
  sellerLeads: SellerLeadItem[];
  packageRequests: PackageRequestRow[];
  invoices: InvoiceRow[];
  addonOrders: AddonOrderRow[];
  sellerAnalytics: SellerAnalytics | null;
}

function formatShortDate(value: string | Date | null | undefined): string {
  if (!value) return "-";
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

function daysLeftUntil(value: string | null | undefined): number | null {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return Math.ceil((d.getTime() - Date.now()) / 86400000);
}

export function AccountDashboardClient({ initialUser }: { initialUser: SessionUser }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialTabParam = searchParams.get("tab");
  const openNewParam = searchParams.get("new") === "1";

  const [user, setUser] = useState<SessionUser>(initialUser);
  const [data, setData] = useState<OverviewResponse | null>(null);
  const [categoryOptions, setCategoryOptions] = useState<
    { id: string; name: string; parentId: string | null }[]
  >(CATEGORIES.map((c) => ({ id: c.id, name: c.name, parentId: null })));
  const [cityOptions, setCityOptions] = useState<{ name: string }[]>(
    CITIES.map((c) => ({ name: c.name }))
  );
  const [loading, setLoading] = useState(true);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [tab, setTab] = useState<
    | "listings"
    | "store"
    | "leads"
    | "contacted"
    | "saved"
    | "packages"
    | "analytics"
    | "profile"
  >(
    initialTabParam === "packages"
      ? "packages"
      : initialTabParam === "saved"
        ? "saved"
        : initialTabParam === "profile"
          ? "profile"
          : initialTabParam === "store" && initialUser.role !== "buyer"
            ? "store"
            : initialTabParam === "leads" && initialUser.role !== "buyer"
              ? "leads"
              : initialTabParam === "contacted"
                ? "contacted"
                : initialUser.role === "buyer"
                  ? "contacted"
                  : "listings"
  );

  // Store profile state
  const [storeBusinessName, setStoreBusinessName] = useState(
    initialUser.businessName || initialUser.name || ""
  );
  const [storeSlug, setStoreSlug] = useState(initialUser.storeSlug || "");
  const [storeAbout, setStoreAbout] = useState(initialUser.about || "");
  const [storeAddress, setStoreAddress] = useState(initialUser.address || "");
  const [storeHours, setStoreHours] = useState(initialUser.openingHours || "");
  const [storeMapUrl, setStoreMapUrl] = useState(initialUser.mapUrl || "");
  const [storeLogoUrl, setStoreLogoUrl] = useState(initialUser.logoUrl || "");
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [savingStore, setSavingStore] = useState(false);
  const [storeError, setStoreError] = useState<string | null>(null);
  const [listingActionId, setListingActionId] = useState<string | null>(null);

  // Listing Editor Modal state
  const [editorOpen, setEditorOpen] = useState(openNewParam && initialUser.role !== "buyer");
  const [editing, setEditing] = useState<PublicListing | null>(null);
  const [fTitle, setFTitle] = useState("");
  const [fCategory, setFCategory] = useState(CATEGORIES[0]?.id || "retail-wholesale");
  const [fSubcategory, setFSubcategory] = useState("");
  const [fCity, setFCity] = useState(initialUser.city || "Karachi");
  const [fArea, setFArea] = useState("");
  const [fPhone, setFPhone] = useState(initialUser.phone || "");
  const [fPrice, setFPrice] = useState("");
  const [fUnit, setFUnit] = useState("");
  const [fCondition, setFCondition] = useState<"new" | "used" | "service">("new");
  const [fDesc, setFDesc] = useState("");
  const [fAttributes, setFAttributes] = useState<Record<string, string>>({});
  const [fImages, setFImages] = useState<string[]>([]);
  const [fVideoUrl, setFVideoUrl] = useState("");
  const [uploadingPhotos, setUploadingPhotos] = useState(false);
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [savingListing, setSavingListing] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Upgrade modal state
  const [upgradeTier, setUpgradeTier] = useState<PackageTier | null>(null);
  const [payMethod, setPayMethod] = useState(PAYMENT_ACCOUNTS[0].bankName);
  const [payRef, setPayRef] = useState("");
  const [receiptUrl, setReceiptUrl] = useState("");
  const [uploadingReceipt, setUploadingReceipt] = useState(false);
  const [payNotes, setPayNotes] = useState("");
  const [upgradeError, setUpgradeError] = useState<string | null>(null);
  const [submittingUpgrade, setSubmittingUpgrade] = useState(false);
  const [billingCycle, setBillingCycle] = useState<BillingCycle>("monthly");

  // Promote (Ad Boost / Spotlight) modal state
  const [promoteTarget, setPromoteTarget] = useState<{
    listingId: string;
    listingTitle: string;
    addonId: AddonId;
  } | null>(null);
  const [promoPayMethod, setPromoPayMethod] = useState(PAYMENT_ACCOUNTS[0].bankName);
  const [promoRef, setPromoRef] = useState("");
  const [promoReceiptUrl, setPromoReceiptUrl] = useState("");
  const [promoNotes, setPromoNotes] = useState("");
  const [promoError, setPromoError] = useState<string | null>(null);
  const [promoSubmitting, setPromoSubmitting] = useState(false);
  const [uploadingPromoReceipt, setUploadingPromoReceipt] = useState(false);
  const [promoteSelectId, setPromoteSelectId] = useState("");

  // Seller lead actions
  const [leadActionId, setLeadActionId] = useState<string | null>(null);
  const [counterLeadId, setCounterLeadId] = useState<string | null>(null);
  const [counterAmount, setCounterAmount] = useState("");

  // Seller activation state
  const [bizNameInput, setBizNameInput] = useState("");
  const [activatingSeller, setActivatingSeller] = useState(false);

  // Profile & password state
  const [profileName, setProfileName] = useState(initialUser.name);
  const [profilePhone, setProfilePhone] = useState(initialUser.phone);
  const [profileCity, setProfileCity] = useState(initialUser.city);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [deletingSearchId, setDeletingSearchId] = useState<string | null>(null);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  const [toast, setToast] = useState<string | null>(null);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast((p) => (p === msg ? null : p)), 3200);
  }

  function toggleSidebar() {
    setSidebarCollapsed((prev) => !prev);
  }

  const fetchOverview = useCallback(async (): Promise<OverviewResponse | null> => {
    const res = await fetch("/api/account/overview");
    if (res.status === 401) {
      router.push("/login?next=/account");
      return null;
    }
    if (!res.ok) return null;
    return (await res.json()) as OverviewResponse;
  }, [router]);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const json = await fetchOverview();
      if (json) {
        setData(json);
        setUser(json.user);
      }
    } finally {
      setLoading(false);
    }
  }, [fetchOverview]);

  useEffect(() => {
    let active = true;
    fetch("/api/taxonomy")
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!active || !json) return;
        if (Array.isArray(json.categories) && json.categories.length > 0) {
          setCategoryOptions(
            json.categories.map((c: { id: string; name: string; parentId?: string | null }) => ({
              id: String(c.id),
              name: String(c.name),
              parentId: c.parentId ? String(c.parentId) : null,
            }))
          );
        }
        if (Array.isArray(json.cities) && json.cities.length > 0) {
          setCityOptions(
            json.cities.map((c: { name: string }) => ({ name: String(c.name) }))
          );
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    fetchOverview()
      .then((json) => {
        if (active && json) {
          setData(json);
          setUser(json.user);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchOverview]);

  const majorCategoryOptions = useMemo(
    () => categoryOptions.filter((c) => !c.parentId),
    [categoryOptions]
  );
  const subcategoryOptions = useMemo(
    () => categoryOptions.filter((c) => c.parentId === fCategory),
    [categoryOptions, fCategory]
  );

  function openEditor(item: PublicListing | null) {
    setEditing(item);
    setFTitle(item?.title || "");
    setFCategory(item?.category || CATEGORIES[0]?.id || "retail-wholesale");
    setFSubcategory(item?.subcategory || "");
    setFCity(item?.city || user.city || "Karachi");
    setFArea(item?.area || "");
    setFPhone(item?.phone || user.phone || "");
    setFPrice(item?.price != null ? String(item.price) : "");
    setFUnit(item?.unit || "");
    setFCondition(item?.itemCondition || "new");
    setFDesc(item?.description || "");
    setFAttributes(item?.attributes || {});
    setFImages(item?.images || []);
    setFVideoUrl(PACKAGES[user.packageTier].videoAllowed ? item?.videoUrl || "" : "");
    setFormError(null);
    setEditorOpen(true);
  }

  async function handlePhotoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    if (!files.length) return;
    const photoLimit = PACKAGES[user.packageTier].maxImages;
    const available = photoLimit - fImages.length;
    if (available <= 0) {
      showToast(
        `Your ${PACKAGES[user.packageTier].name} package allows up to ${photoLimit} photo${photoLimit === 1 ? "" : "s"} per listing.`
      );
      return;
    }

    const fd = new FormData();
    files.slice(0, available).forEach((f) => fd.append("files", f));
    setUploadingPhotos(true);
    setFormError(null);
    try {
      const res = await fetch("/api/uploads", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok) {
        setFormError(json.error || "Photo upload failed.");
        return;
      }
      setFImages((prev) => [...prev, ...json.urls].slice(0, photoLimit));
    } catch {
      setFormError("Photo upload failed.");
    } finally {
      setUploadingPhotos(false);
    }
  }

  async function handleVideoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const fd = new FormData();
    fd.append("video", file);
    setUploadingVideo(true);
    setFormError(null);
    try {
      const res = await fetch("/api/uploads", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok) {
        setFormError(json.error || "Video upload failed.");
        return;
      }
      setFVideoUrl(json.videoUrl);
      showToast("Video uploaded!");
    } catch {
      setFormError("Video upload failed.");
    } finally {
      setUploadingVideo(false);
    }
  }

  async function handleSaveListing(e: React.FormEvent) {
    e.preventDefault();
    if (!fSubcategory) {
      setFormError("Please select a subcategory.");
      return;
    }
    setSavingListing(true);
    setFormError(null);
    try {
      const payload = {
        title: fTitle,
        category: fCategory,
        subcategory: fSubcategory,
        city: fCity,
        area: fArea,
        phone: fPhone,
        price: fPrice === "" ? null : Number(fPrice),
        unit: fUnit,
        itemCondition: fCondition,
        description: fDesc,
        attributes: fAttributes,
        images: fImages,
        videoUrl: fVideoUrl,
      };

      const url = editing ? `/api/listings/${editing.id}` : "/api/listings";
      const method = editing ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        setFormError(json.error || "Could not save listing.");
        return;
      }
      setEditorOpen(false);
      showToast(json.message || "Listing saved!");
      await loadOverview();
    } catch {
      setFormError("Network error while saving listing.");
    } finally {
      setSavingListing(false);
    }
  }

  async function handleDeleteListing(id: string) {
    if (!confirm("Delete this listing permanently?")) return;
    const res = await fetch(`/api/listings/${id}`, { method: "DELETE" });
    if (res.ok) {
      showToast("Listing deleted.");
      await loadOverview();
    } else {
      showToast("Could not delete listing.");
    }
  }

  async function handleListingAction(id: string, action: "mark_sold" | "renew") {
    if (action === "mark_sold" && !confirm("Mark this listing as sold? It will be hidden from buyers.")) {
      return;
    }
    if (action === "renew" && !confirm("Renew this listing?")) return;
    setListingActionId(id);
    try {
      const res = await fetch(`/api/listings/${id}/status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || "Could not update listing.");
        return;
      }
      showToast(json.message || "Listing updated.");
      await loadOverview();
    } catch {
      showToast("Network error while updating listing.");
    } finally {
      setListingActionId(null);
    }
  }

  async function handleLogoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const fd = new FormData();
    fd.append("logo", file);
    setUploadingLogo(true);
    setStoreError(null);
    try {
      const res = await fetch("/api/uploads", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok) {
        setStoreError(json.error || "Logo upload failed.");
        return;
      }
      setStoreLogoUrl(json.logoUrl);
      showToast("Logo uploaded. Save profile to publish it.");
    } catch {
      setStoreError("Logo upload failed.");
    } finally {
      setUploadingLogo(false);
    }
  }

  async function handleSaveStore(e: React.FormEvent) {
    e.preventDefault();
    setSavingStore(true);
    setStoreError(null);
    try {
      const res = await fetch("/api/account/store", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          businessName: storeBusinessName,
          storeSlug,
          about: storeAbout,
          address: storeAddress,
          openingHours: storeHours,
          mapUrl: storeMapUrl,
          logoUrl: storeLogoUrl,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setStoreError(json.error || "Could not save store profile.");
        return;
      }
      if (json.storeSlug) setStoreSlug(json.storeSlug);
      showToast(json.message || "Store profile updated.");
      await loadOverview();
    } catch {
      setStoreError("Network error while saving store profile.");
    } finally {
      setSavingStore(false);
    }
  }

  async function handleBecomeSeller(e: React.FormEvent) {
    e.preventDefault();
    setActivatingSeller(true);
    try {
      const res = await fetch("/api/account/upgrade", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "become_seller", businessName: bizNameInput }),
      });
      if (res.ok) {
        showToast("Seller mode activated! You can now publish listings.");
        setTab("listings");
        await loadOverview();
        router.refresh();
      }
    } finally {
      setActivatingSeller(false);
    }
  }

  async function handleReceiptUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const fd = new FormData();
    fd.append("receipt", file);
    setUploadingReceipt(true);
    setUpgradeError(null);
    try {
      const res = await fetch("/api/uploads", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok) {
        setUpgradeError(json.error || "Receipt upload failed.");
        return;
      }
      setReceiptUrl(json.receiptUrl);
    } catch {
      setUpgradeError("Receipt upload failed.");
    } finally {
      setUploadingReceipt(false);
    }
  }

  function openUpgrade(tier: PackageTier) {
    setBillingCycle("monthly");
    setUpgradeError(null);
    setUpgradeTier(tier);
  }

  async function handleRequestUpgrade(e: React.FormEvent) {
    e.preventDefault();
    if (!upgradeTier) return;
    if (!receiptUrl) {
      setUpgradeError("Please upload your payment receipt screenshot first.");
      return;
    }
    setSubmittingUpgrade(true);
    setUpgradeError(null);
    try {
      const res = await fetch("/api/account/upgrade", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          packageTier: upgradeTier,
          billingCycle,
          paymentMethod: payMethod,
          paymentReference: payRef,
          receiptUrl,
          notes: payNotes,
        }),
      });
      const json = await res.json();
      if (res.ok) {
        setUpgradeTier(null);
        setPayRef("");
        setReceiptUrl("");
        setPayNotes("");
        setBillingCycle("monthly");
        showToast(json.message || "Upgrade request submitted!");
        await loadOverview();
      } else {
        setUpgradeError(json.error || "Request failed.");
      }
    } finally {
      setSubmittingUpgrade(false);
    }
  }

  async function handleDeleteSavedSearch(id: string) {
    setDeletingSearchId(id);
    try {
      const res = await fetch(`/api/account/saved-searches?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      const json = await res.json();
      showToast(res.ok ? json.message || "Saved search removed." : json.error || "Could not remove saved search.");
      if (res.ok) await loadOverview();
    } catch {
      showToast("Network error while removing saved search.");
    } finally {
      setDeletingSearchId(null);
    }
  }

  function savedSearchHref(query: Record<string, unknown>): string {
    const qs = new URLSearchParams();
    for (const key of ["q", "category", "city", "minPrice", "maxPrice"]) {
      const value = query[key];
      if (value != null && String(value) !== "") qs.set(key, String(value));
    }
    if (query.verified) qs.set("verified", "1");
    const encoded = qs.toString();
    return encoded ? `/search?${encoded}` : "/search";
  }

  async function handleProfileSave(e: React.FormEvent) {
    e.preventDefault();
    setProfileSaving(true);
    setProfileError(null);
    try {
      const res = await fetch("/api/account/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: profileName,
          phone: profilePhone,
          city: profileCity,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setProfileError(json.error || "Could not update profile.");
        return;
      }
      setUser((prev) => ({
        ...prev,
        name: profileName.trim(),
        phone: profilePhone.trim(),
        city: profileCity.trim(),
      }));
      showToast(json.message || "Profile updated successfully.");
      await loadOverview();
      router.refresh();
    } catch {
      setProfileError("Network error while saving profile.");
    } finally {
      setProfileSaving(false);
    }
  }

  async function handlePasswordChange(e: React.FormEvent) {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      setPasswordError("New password and confirm password do not match.");
      return;
    }
    setPasswordSaving(true);
    setPasswordError(null);
    try {
      const res = await fetch("/api/account/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const json = await res.json();
      if (!res.ok) {
        setPasswordError(json.error || "Could not change password.");
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      showToast(json.message || "Password updated.");
    } catch {
      setPasswordError("Network error while changing password.");
    } finally {
      setPasswordSaving(false);
    }
  }

  function openPromote(listingId: string, listingTitle: string, addonId: AddonId) {
    setPromoteTarget({ listingId, listingTitle, addonId });
    setPromoPayMethod(PAYMENT_ACCOUNTS[0].bankName);
    setPromoRef("");
    setPromoReceiptUrl("");
    setPromoNotes("");
    setPromoError(null);
  }

  async function handlePromoReceiptUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const fd = new FormData();
    fd.append("receipt", file);
    setUploadingPromoReceipt(true);
    setPromoError(null);
    try {
      const res = await fetch("/api/uploads", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok) {
        setPromoError(json.error || "Receipt upload failed.");
        return;
      }
      setPromoReceiptUrl(json.receiptUrl);
    } catch {
      setPromoError("Receipt upload failed.");
    } finally {
      setUploadingPromoReceipt(false);
    }
  }

  async function handleRequestAddon(e: React.FormEvent) {
    e.preventDefault();
    if (!promoteTarget) return;
    if (!promoReceiptUrl) {
      setPromoError("Please upload your payment receipt screenshot first.");
      return;
    }
    setPromoSubmitting(true);
    setPromoError(null);
    try {
      const res = await fetch("/api/account/addons", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          listingId: promoteTarget.listingId,
          addonId: promoteTarget.addonId,
          paymentMethod: promoPayMethod,
          paymentReference: promoRef,
          receiptUrl: promoReceiptUrl,
          notes: promoNotes,
        }),
      });
      const json = await res.json();
      if (res.ok) {
        setPromoteTarget(null);
        showToast(json.message || "Add-on order submitted!");
        await loadOverview();
      } else {
        setPromoError(json.error || "Request failed.");
      }
    } finally {
      setPromoSubmitting(false);
    }
  }

  async function handleLeadAction(leadId: string, payload: Record<string, unknown>) {
    setLeadActionId(leadId);
    try {
      const res = await fetch(`/api/leads/${leadId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || "Could not update lead.");
        return;
      }
      showToast(json.message || "Lead updated.");
      setCounterLeadId(null);
      setCounterAmount("");
      await loadOverview();
    } catch {
      showToast("Network error while updating lead.");
    } finally {
      setLeadActionId(null);
    }
  }

  const pkg = PACKAGES[user.packageTier];
  const activeListingsCount =
    data?.myListings.filter((l) => l.status === "approved" || l.status === "pending").length ?? 0;
  const pkgDaysLeft = daysLeftUntil(user.packageExpiresAt);
  const liveListings = data?.myListings.filter((l) => l.status === "approved") ?? [];
  const selectedPromoteListing =
    liveListings.find((listing) => listing.id === promoteSelectId) ?? liveListings[0];
  const activePromoteAddon = promoteTarget ? getAddon(promoteTarget.addonId) ?? null : null;
  const accountNavItems: Array<{
    id: typeof tab;
    label: string;
    icon: typeof Store;
    show: boolean;
  }> = [
    {
      id: "listings",
      label: `My Listings (${data?.myListings.length ?? 0})`,
      icon: Store,
      show: user.role !== "buyer",
    },
    { id: "store", label: "Store Profile", icon: Store, show: user.role !== "buyer" },
    {
      id: "contacted",
      label: `Contacted Sellers (${data?.contactedListings.length ?? 0})`,
      icon: Phone,
      show: true,
    },
    {
      id: "leads",
      label: `Buyer Inquiries & Offers (${data?.sellerLeads?.length ?? 0})`,
      icon: HandCoins,
      show: user.role !== "buyer",
    },
    {
      id: "saved",
      label: `Saved (${data?.savedListings.length ?? 0})`,
      icon: Heart,
      show: true,
    },
    {
      id: "packages",
      label: user.role === "buyer" ? "Become a Seller" : "Packages",
      icon: Package,
      show: true,
    },
    { id: "analytics", label: "Lead Analytics", icon: BarChart3, show: user.role !== "buyer" },
    { id: "profile", label: "Profile & Security", icon: User, show: true },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#f4f6fa]">
      <Navbar user={user} />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 w-full flex-1 flex flex-col lg:flex-row lg:items-start gap-6">
        {/* COLLAPSIBLE ACCOUNT SIDEBAR */}
        <aside
          className={`relative bg-white border border-[#e6e8ee] rounded-3xl p-3 lg:sticky lg:top-24 w-full lg:shrink-0 transition-all duration-200 ${
            sidebarCollapsed
              ? "lg:w-[76px] lg:[&_.acct-label]:hidden lg:[&_.acct-nav-item]:justify-center lg:[&_.acct-nav-item]:px-2.5 lg:[&_.acct-nav-item]:gap-0"
              : "lg:w-[250px]"
          }`}
        >
          <div
            className={`hidden lg:flex items-center mb-3 ${
              sidebarCollapsed ? "justify-center" : "px-1.5"
            }`}
          >
            {!sidebarCollapsed ? (
              <span className="text-[11px] font-extrabold uppercase tracking-widest text-[#6c7791]">
                My Account
              </span>
            ) : (
              <span className="w-10 h-10 rounded-xl bg-[#f4f6fa] text-[#0f1d36] grid place-items-center">
                <User className="w-5 h-5" />
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={toggleSidebar}
            title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="hidden lg:grid absolute -right-3 top-[64px] z-20 w-8 h-8 rounded-full bg-white text-[#0f1d36] border border-[#e6e8ee] shadow-md place-items-center hover:border-[#0f8a5f] cursor-pointer transition"
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen className="w-4 h-4" />
            ) : (
              <PanelLeftClose className="w-4 h-4" />
            )}
          </button>
          <nav className="flex lg:flex-col gap-1.5 overflow-x-auto lg:overflow-visible">
            {accountNavItems
              .filter((item) => item.show)
              .map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id)}
                    title={item.label}
                    className={`acct-nav-item inline-flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition cursor-pointer whitespace-nowrap ${
                      tab === item.id
                        ? "bg-[#0b1a33] text-white"
                        : "text-[#3b4863] hover:bg-[#f7f8fb]"
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="acct-label">{item.label}</span>
                  </button>
                );
              })}
          </nav>
        </aside>

        <main className="min-w-0 flex-1 w-full">
        {/* Account Header Banner */}
        <div className="bg-white border border-[#e6e8ee] rounded-3xl p-6 sm:p-8 mb-6 flex flex-wrap items-center justify-between gap-6">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold uppercase bg-[#0b1a33] text-white">
                {user.role}
              </span>
              {user.role !== "buyer" && (
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold uppercase ${
                    user.packageTier === "premium"
                      ? "bg-[#0b1a33] text-[#ffb627]"
                      : user.packageTier === "featured"
                        ? "bg-[#ffb627] text-[#0b1a33]"
                        : "bg-[#e8f6ef] text-[#0a6b49]"
                  }`}
                >
                  {user.packageTier === "premium" && <Crown className="w-3 h-3" />}
                  {pkg.name} Package
                </span>
              )}
              {user.packageStatus === "pending_upgrade" && user.requestedPackage && (
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#fff4e0] text-[#b54708]">
                  {PACKAGES[user.requestedPackage].name} request pending
                </span>
              )}
            </div>

            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0f1d36]">
              {user.businessName || user.name}
            </h1>
            <p className="text-sm text-[#6c7791] mt-0.5">
              {user.email} · {user.phone} · {user.city}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {user.role !== "buyer" ? (
              <>
                <div className="bg-[#f7f8fb] border border-[#e6e8ee] rounded-2xl px-4 py-2.5 text-right">
                  <span className="block text-[11px] font-bold uppercase text-[#6c7791]">
                    Listing Quota
                  </span>
                  <b className="font-display text-lg text-[#0f1d36]">
                    {activeListingsCount} / {pkg.maxListings === null ? "Unlimited" : pkg.maxListings}
                  </b>
                </div>
                <button
                  type="button"
                  onClick={() => openEditor(null)}
                  className="inline-flex items-center gap-2 bg-[#0f8a5f] hover:bg-[#0a6b49] text-white font-bold px-5 py-3 rounded-xl text-sm transition cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Add Listing
                </button>
                {user.storeSlug && (
                  <Link
                    href={`/store/${user.storeSlug}`}
                    target="_blank"
                    className="inline-flex items-center gap-2 bg-white border border-[#e6e8ee] hover:border-[#0f8a5f] text-[#0f1d36] font-bold px-4 py-3 rounded-xl text-sm transition"
                  >
                    <ExternalLink className="w-4 h-4" />
                    View Store
                  </Link>
                )}
              </>
            ) : (
              <Link
                href="/"
                className="inline-flex items-center gap-2 bg-[#0f8a5f] hover:bg-[#0a6b49] text-white font-bold px-5 py-3 rounded-xl text-sm transition"
              >
                Browse Marketplace
              </Link>
            )}
          </div>
        </div>

        {loading ? (
          <div className="bg-white border border-[#e6e8ee] rounded-3xl p-12 text-center text-[#6c7791]">
            Loading your dashboard…
          </div>
        ) : (
          <>
            {/* MY LISTINGS */}
            {tab === "listings" && user.role !== "buyer" && (
              <div>
                {!data?.myListings.length ? (
                  <div className="bg-white border border-dashed border-[#c5cad6] rounded-3xl p-12 text-center">
                    <h2 className="font-display text-2xl font-bold text-[#0f1d36] mb-2">
                      Post your first listing
                    </h2>
                    <p className="text-sm text-[#6c7791] mb-5">
                      Add photos, price in Rs, and reach buyers across Pakistan.
                    </p>
                    <button
                      type="button"
                      onClick={() => openEditor(null)}
                      className="inline-flex items-center gap-2 bg-[#0f8a5f] text-white font-bold px-5 py-3 rounded-xl text-sm hover:bg-[#0a6b49] cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      Create Listing
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                    {data.myListings.map((item) => {
                      const cat = getCategory(item.category);
                      return (
                        <div
                          key={item.id}
                          className="bg-white border border-[#e6e8ee] rounded-2xl overflow-hidden flex flex-col"
                        >
                          <div
                            className="relative h-40 flex items-center justify-center text-white"
                            style={{
                              background: `linear-gradient(135deg, ${cat.gradient[0]}, ${cat.gradient[1]})`,
                            }}
                          >
                            {item.images[0] ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={item.images[0]}
                                alt={item.title}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <span className="text-sm font-bold opacity-85">{cat.name}</span>
                            )}
                            <span
                              className={`absolute top-3 left-3 text-[11px] font-bold px-2.5 py-1 rounded-full ${
                                item.status === "approved"
                                  ? "bg-[#e8f6ef] text-[#0a6b49]"
                                  : item.status === "pending"
                                    ? "bg-[#fff4e0] text-[#b54708]"
                                    : item.status === "sold"
                                      ? "bg-[#eef0f4] text-[#3b4863]"
                                      : "bg-[#fdecea] text-[#d92d20]"
                              }`}
                            >
                              {item.status === "approved"
                                ? "Live"
                                : item.status === "pending"
                                  ? "Waiting for review"
                                  : item.status === "sold"
                                    ? "Sold"
                                    : "Not approved"}
                            </span>
                            <span className="absolute top-3 right-3 text-[11px] font-bold px-2.5 py-1 rounded-full bg-[#0b1a33]/85 text-[#ffb627] uppercase">
                              {item.packageTier}
                            </span>
                          </div>

                          <div className="p-4 flex flex-col flex-1 gap-1.5">
                            <h3 className="font-bold text-base text-[#0f1d36] line-clamp-1">
                              {item.title}
                            </h3>
                            <p className="text-xs text-[#6c7791]">
                              {cat.shortName}
                              {item.subcategoryName ? ` · ${item.subcategoryName}` : ""} ·{" "}
                              {item.area ? `${item.area}, ` : ""}
                              {item.city}
                            </p>
                            <p className="font-extrabold text-sm text-[#0f8a5f]">
                              {formatRs(item.price)}
                            </p>

                            {item.status === "approved" && (
                              <Link
                                href={`/listings/${item.id}`}
                                className="inline-flex items-center gap-1 text-xs font-bold text-[#0f8a5f] hover:underline mt-1"
                              >
                                View on marketplace
                                <ExternalLink className="w-3 h-3" />
                              </Link>
                            )}

                            {(item.isBoosted || item.isSpotlight) && (
                              <div className="flex flex-wrap gap-1.5 mt-1">
                                {item.isBoosted && (
                                  <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-[#e8f6ef] text-[#0a6b49]">
                                    Boosted
                                  </span>
                                )}
                                {item.isSpotlight && (
                                  <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-[#fff4e0] text-[#b54708]">
                                    Spotlight
                                  </span>
                                )}
                              </div>
                            )}

                            <div className="mt-auto pt-3 flex flex-wrap gap-2">
                              {item.status === "approved" && (
                                <button
                                  type="button"
                                  onClick={() => openPromote(item.id, item.title, "boost_7")}
                                  className="inline-flex items-center justify-center gap-1.5 border border-[#e6e8ee] hover:border-[#0f8a5f] rounded-xl px-3 py-2 text-xs font-bold text-[#3b4863] cursor-pointer"
                                >
                                  <Megaphone className="w-3.5 h-3.5" />
                                  Promote
                                </button>
                              )}
                              {item.status === "approved" && (
                                <button
                                  type="button"
                                  disabled={listingActionId === item.id}
                                  onClick={() => handleListingAction(item.id, "mark_sold")}
                                  className="inline-flex items-center justify-center gap-1.5 border border-[#e6e8ee] hover:border-[#0f8a5f] rounded-xl px-3 py-2 text-xs font-bold text-[#3b4863] disabled:opacity-50 cursor-pointer"
                                >
                                  <PackageCheck className="w-3.5 h-3.5" />
                                  Mark Sold
                                </button>
                              )}
                              {(item.status === "sold" || item.status === "rejected") && (
                                <button
                                  type="button"
                                  disabled={listingActionId === item.id}
                                  onClick={() => handleListingAction(item.id, "renew")}
                                  className="inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold bg-[#0f8a5f] hover:bg-[#0a6b49] text-white disabled:opacity-50 cursor-pointer"
                                >
                                  <RefreshCw className="w-3.5 h-3.5" />
                                  {item.status === "sold" ? "Renew Listing" : "Resubmit"}
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => openEditor(item)}
                                className="flex-1 inline-flex items-center justify-center gap-1.5 border border-[#e6e8ee] hover:border-[#c5cad6] rounded-xl py-2 text-xs font-bold cursor-pointer"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteListing(item.id)}
                                className="inline-flex items-center justify-center gap-1.5 border border-[#e6e8ee] hover:border-[#d92d20] text-[#d92d20] rounded-xl px-3.5 py-2 text-xs font-bold cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                Delete
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* STORE PROFILE (SELLER STOREFRONT) */}
            {tab === "store" && user.role !== "buyer" && (
              <div className="grid lg:grid-cols-[1fr_320px] gap-6 items-start">
                <form
                  onSubmit={handleSaveStore}
                  className="bg-white border border-[#e6e8ee] rounded-3xl p-6 sm:p-8 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="font-display text-xl font-extrabold text-[#0f1d36]">
                        Store Profile
                      </h2>
                      <p className="text-sm text-[#6c7791] mt-0.5">
                        This public page powers your storefront on FindKero.
                      </p>
                    </div>
                    {user.storeSlug && (
                      <Link
                        href={`/store/${user.storeSlug}`}
                        target="_blank"
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#e6e8ee] hover:border-[#0f8a5f] text-xs font-bold text-[#0f1d36]"
                      >
                        View Store
                        <ExternalLink className="w-3 h-3" />
                      </Link>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-4">
                    {storeLogoUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={storeLogoUrl}
                        alt="Store logo"
                        className="w-20 h-20 rounded-2xl object-cover border border-[#e6e8ee] bg-[#f7f8fb]"
                      />
                    ) : (
                      <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-[#3fd69a] to-[#0f8a5f] text-[#0b1a33] font-display text-3xl font-extrabold grid place-items-center">
                        {(storeBusinessName || user.name).charAt(0).toUpperCase()}
                      </div>
                    )}
                    <div>
                      <label className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#e6e8ee] hover:border-[#0f8a5f] text-xs font-bold text-[#0f1d36] cursor-pointer bg-[#fafbfc]">
                        <ImagePlus className="w-4 h-4" />
                        {uploadingLogo ? "Uploading…" : "Upload Logo"}
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleLogoUpload}
                          className="hidden"
                        />
                      </label>
                      <p className="text-[11px] text-[#6c7791] mt-1.5">
                        Square JPG/PNG/WebP up to 5MB. Shown on your store page.
                      </p>
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-[#3b4863] mb-1">
                        Business / Store Name *
                      </label>
                      <input
                        required
                        maxLength={160}
                        value={storeBusinessName}
                        onChange={(e) => setStoreBusinessName(e.target.value)}
                        placeholder="e.g. Karachi Mobile Point"
                        className="w-full border border-[#e6e8ee] rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-[#0f8a5f]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#3b4863] mb-1">
                        Store Link
                      </label>
                      <div className="flex items-center">
                        <span className="px-3 py-2.5 rounded-l-xl border border-r-0 border-[#e6e8ee] bg-[#f7f8fb] text-xs font-semibold text-[#6c7791]">
                          /store/
                        </span>
                        <input
                          value={storeSlug}
                          onChange={(e) => setStoreSlug(e.target.value)}
                          placeholder="your-store-name"
                          maxLength={80}
                          className="w-full border border-[#e6e8ee] rounded-r-xl px-3.5 py-2.5 text-sm outline-none focus:border-[#0f8a5f]"
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#3b4863] mb-1">About</label>
                    <textarea
                      rows={4}
                      maxLength={1500}
                      value={storeAbout}
                      onChange={(e) => setStoreAbout(e.target.value)}
                      placeholder="Tell buyers about your business, products and services…"
                      className="w-full border border-[#e6e8ee] rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-[#0f8a5f]"
                    />
                  </div>

                  <div className="grid sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-[#3b4863] mb-1">Address</label>
                      <input
                        value={storeAddress}
                        onChange={(e) => setStoreAddress(e.target.value)}
                        placeholder="Shop / street, area, city"
                        maxLength={250}
                        className="w-full border border-[#e6e8ee] rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-[#0f8a5f]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#3b4863] mb-1">
                        Opening Hours
                      </label>
                      <input
                        value={storeHours}
                        onChange={(e) => setStoreHours(e.target.value)}
                        placeholder="e.g. Mon - Sat, 10:00 AM - 8:00 PM"
                        maxLength={160}
                        className="w-full border border-[#e6e8ee] rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-[#0f8a5f]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#3b4863] mb-1">
                      Map Link (optional)
                    </label>
                    <input
                      value={storeMapUrl}
                      onChange={(e) => setStoreMapUrl(e.target.value)}
                      placeholder="https://maps.google.com/..."
                      maxLength={500}
                      className="w-full border border-[#e6e8ee] rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-[#0f8a5f]"
                    />
                  </div>

                  {storeError && (
                    <div className="bg-[#fdecea] text-[#d92d20] text-xs font-semibold p-3 rounded-xl">
                      {storeError}
                    </div>
                  )}

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={savingStore || uploadingLogo}
                      className="px-6 py-2.5 rounded-xl bg-[#0f8a5f] hover:bg-[#0a6b49] disabled:opacity-60 text-white text-sm font-bold cursor-pointer"
                    >
                      {savingStore ? "Saving…" : "Save Store Profile"}
                    </button>
                  </div>
                </form>

                <aside className="bg-white border border-[#e6e8ee] rounded-3xl p-5 space-y-3">
                  <h3 className="font-bold text-sm text-[#0f1d36]">Storefront tips</h3>
                  <p className="text-xs text-[#6c7791] leading-relaxed">
                    Add a clear logo, a short about section and your opening hours so buyers trust
                    your business.
                  </p>
                  <p className="text-xs text-[#6c7791] leading-relaxed">
                    Your store page lists every live approved listing automatically and is linked
                    from your listing pages.
                  </p>
                  <div className="p-3.5 rounded-2xl bg-[#f7f8fb] border border-[#e6e8ee] text-xs text-[#6c7791]">
                    Public URL:
                    <br />
                    <b className="text-[#0f1d36] break-all">
                      /store/{user.storeSlug || storeSlug || "..."}
                    </b>
                  </div>
                </aside>
              </div>
            )}

            {/* PROFILE & SECURITY */}
            {tab === "profile" && (
              <div className="grid lg:grid-cols-2 gap-6 items-start">
                <form
                  onSubmit={handleProfileSave}
                  className="bg-white border border-[#e6e8ee] rounded-3xl p-6 sm:p-8 space-y-4"
                >
                  <div>
                    <h2 className="font-display text-xl font-extrabold text-[#0f1d36]">
                      Profile Details
                    </h2>
                    <p className="text-sm text-[#6c7791] mt-0.5">
                      Update your personal contact information.
                    </p>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#3b4863] mb-1">
                      Full Name *
                    </label>
                    <input
                      required
                      maxLength={120}
                      value={profileName}
                      onChange={(e) => setProfileName(e.target.value)}
                      className="w-full border border-[#e6e8ee] rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-[#0f8a5f]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#3b4863] mb-1">
                      Email Address
                    </label>
                    <input
                      disabled
                      value={user.email}
                      className="w-full border border-[#e6e8ee] rounded-xl px-3.5 py-2.5 text-sm bg-[#f7f8fb] text-[#6c7791] outline-none"
                    />
                    <p className="text-[11px] text-[#6c7791] mt-1">
                      Email address cannot be changed from here.
                    </p>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#3b4863] mb-1">
                      Mobile Number *
                    </label>
                    <input
                      required
                      maxLength={25}
                      value={profilePhone}
                      onChange={(e) => setProfilePhone(e.target.value)}
                      placeholder="03XX-XXXXXXX"
                      className="w-full border border-[#e6e8ee] rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-[#0f8a5f]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#3b4863] mb-1">City *</label>
                    <select
                      required
                      value={profileCity}
                      onChange={(e) => setProfileCity(e.target.value)}
                      className="w-full border border-[#e6e8ee] rounded-xl px-3.5 py-2.5 text-sm bg-white outline-none focus:border-[#0f8a5f]"
                    >
                      {profileCity && !CITIES.some((c) => c.name === profileCity) && (
                        <option value={profileCity}>{profileCity}</option>
                      )}
                      {CITIES.map((c) => (
                        <option key={c.name} value={c.name}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  {profileError && (
                    <div className="bg-[#fdecea] text-[#d92d20] text-xs font-semibold p-3 rounded-xl">
                      {profileError}
                    </div>
                  )}
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={profileSaving}
                      className="px-6 py-2.5 rounded-xl bg-[#0f8a5f] hover:bg-[#0a6b49] disabled:opacity-60 text-white text-sm font-bold cursor-pointer"
                    >
                      {profileSaving ? "Saving…" : "Save Profile"}
                    </button>
                  </div>
                </form>

                <form
                  onSubmit={handlePasswordChange}
                  className="bg-white border border-[#e6e8ee] rounded-3xl p-6 sm:p-8 space-y-4"
                >
                  <div>
                    <h2 className="font-display text-xl font-extrabold text-[#0f1d36]">
                      Change Password
                    </h2>
                    <p className="text-sm text-[#6c7791] mt-0.5">
                      Use at least 8 characters. Other devices will be signed out.
                    </p>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#3b4863] mb-1">
                      Current Password *
                    </label>
                    <input
                      required
                      type="password"
                      autoComplete="current-password"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      className="w-full border border-[#e6e8ee] rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-[#0f8a5f]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#3b4863] mb-1">
                      New Password *
                    </label>
                    <input
                      required
                      type="password"
                      autoComplete="new-password"
                      minLength={8}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="At least 8 characters"
                      className="w-full border border-[#e6e8ee] rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-[#0f8a5f]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#3b4863] mb-1">
                      Confirm New Password *
                    </label>
                    <input
                      required
                      type="password"
                      autoComplete="new-password"
                      minLength={8}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="w-full border border-[#e6e8ee] rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-[#0f8a5f]"
                    />
                  </div>
                  {passwordError && (
                    <div className="bg-[#fdecea] text-[#d92d20] text-xs font-semibold p-3 rounded-xl">
                      {passwordError}
                    </div>
                  )}
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={passwordSaving}
                      className="px-6 py-2.5 rounded-xl bg-[#0b1a33] hover:bg-[#13264a] disabled:opacity-60 text-white text-sm font-bold cursor-pointer"
                    >
                      {passwordSaving ? "Updating…" : "Update Password"}
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* CONTACTED SELLERS (REVEALED NUMBERS) */}
            {tab === "contacted" && (
              <div className="bg-white border border-[#e6e8ee] rounded-3xl p-6">
                <h2 className="font-display text-xl font-bold text-[#0f1d36] mb-1">
                  Contacted Sellers &amp; Offers
                </h2>
                <p className="text-sm text-[#6c7791] mb-5">
                  Seller numbers you reveal and offers or inquiries you send are tracked here.
                </p>

                {!data?.contactedListings.length ? (
                  <div className="border border-dashed border-[#c5cad6] rounded-2xl p-10 text-center">
                    <p className="text-sm text-[#6c7791] mb-4">
                      You haven&apos;t contacted any sellers yet.
                    </p>
                    <Link
                      href="/"
                      className="inline-flex items-center gap-2 bg-[#0f8a5f] text-white font-bold px-5 py-2.5 rounded-xl text-sm"
                    >
                      Explore Marketplace
                    </Link>
                  </div>
                ) : (
                  <div className="divide-y divide-[#e6e8ee]">
                    {data.contactedListings.map((lead) => {
                      const wa = lead.phone ? toWhatsAppNumber(lead.phone) : "";
                      const hasOffer = lead.actionType === "offer" && lead.offerAmount != null;
                      const offerStatusClass =
                        lead.offerStatus === "accepted"
                          ? "bg-[#e8f6ef] text-[#0a6b49]"
                          : lead.offerStatus === "rejected"
                            ? "bg-[#fdecea] text-[#d92d20]"
                            : lead.offerStatus === "countered"
                              ? "bg-[#fff4e0] text-[#b54708]"
                              : "bg-[#eef0f4] text-[#3b4863]";
                      return (
                        <div
                          key={lead.leadId}
                          className="py-4 flex flex-wrap items-center justify-between gap-4"
                        >
                          <div className="min-w-0">
                            <Link
                              href={`/listings/${lead.listingId}`}
                              className="font-bold text-[#0f1d36] hover:text-[#0f8a5f]"
                            >
                              {lead.title}
                            </Link>
                            <p className="text-xs text-[#6c7791] mt-0.5">
                              Seller: <b className="text-[#3b4863]">{lead.sellerName}</b> ·{" "}
                              {lead.city} · {formatRs(lead.price)} · Updated{" "}
                              {timeAgo(lead.lastInteractionAt)}
                            </p>

                            {hasOffer && (
                              <div className="mt-2 flex flex-wrap items-center gap-2">
                                <span className="text-xs font-bold text-[#0f1d36]">
                                  Your offer: {formatRs(lead.offerAmount)}
                                </span>
                                <span
                                  className={`text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full ${offerStatusClass}`}
                                >
                                  {lead.offerStatus === "none" ? "pending" : lead.offerStatus}
                                </span>
                                {lead.offerStatus === "countered" && lead.counterAmount != null && (
                                  <>
                                    <span className="text-xs font-bold text-[#b54708]">
                                      Counter offer: {formatRs(lead.counterAmount)}
                                    </span>
                                    <button
                                      type="button"
                                      disabled={leadActionId === lead.leadId}
                                      onClick={() =>
                                        handleLeadAction(lead.leadId, { action: "accept_counter" })
                                      }
                                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0f8a5f] hover:bg-[#0a6b49] text-white text-[11px] font-bold disabled:opacity-50 cursor-pointer"
                                    >
                                      <Check className="w-3.5 h-3.5" />
                                      Accept Counter
                                    </button>
                                  </>
                                )}
                              </div>
                            )}
                            {lead.buyerNote && (
                              <p className="text-xs text-[#3b4863] bg-[#f7f8fb] border border-[#e6e8ee] rounded-xl px-3 py-2 mt-2 max-w-xl">
                                &ldquo;{lead.buyerNote}&rdquo;
                              </p>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            {lead.phone ? (
                              <>
                                <span className="px-3 py-1.5 rounded-xl bg-[#e8f6ef] text-[#0a6b49] font-bold text-sm">
                                  {lead.phone}
                                </span>
                                <a
                                  href={`tel:+${wa}`}
                                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0f8a5f] text-white text-xs font-bold"
                                >
                                  <Phone className="w-3.5 h-3.5" />
                                  Call
                                </a>
                                <a
                                  href={`https://wa.me/${wa}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0b1a33] text-white text-xs font-bold"
                                >
                                  <MessageCircle className="w-3.5 h-3.5 text-[#3fd69a]" />
                                  WhatsApp
                                </a>
                              </>
                            ) : (
                              <>
                                <span className="px-3 py-1.5 rounded-xl bg-[#f7f8fb] border border-dashed border-[#c5cad6] text-[#6c7791] font-bold text-sm tracking-wide">
                                  {lead.maskedPhone}
                                </span>
                                <Link
                                  href={`/listings/${lead.listingId}`}
                                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0f8a5f] hover:bg-[#0a6b49] text-white text-xs font-bold"
                                >
                                  <Lock className="w-3.5 h-3.5" />
                                  Reveal Number
                                </Link>
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* BUYER INQUIRIES & OFFERS (SELLER SIDE) */}
            {tab === "leads" && user.role !== "buyer" && (
              <div className="bg-white border border-[#e6e8ee] rounded-3xl p-6">
                <h2 className="font-display text-xl font-bold text-[#0f1d36] mb-1 flex items-center gap-2">
                  <MessageSquareText className="w-5 h-5 text-[#0f8a5f]" />
                  Buyer Inquiries &amp; Offers
                </h2>
                <p className="text-sm text-[#6c7791] mb-5">
                  Every buyer question, price offer and contact reveal on your listings appears
                  here. Accept, reject or counter offers and update lead status to stay organized.
                </p>

                {!data?.sellerLeads?.length ? (
                  <div className="border border-dashed border-[#c5cad6] rounded-2xl p-10 text-center">
                    <p className="text-sm text-[#6c7791] mb-1">No buyer activity yet.</p>
                    <p className="text-xs text-[#6c7791]">
                      When a buyer sends an inquiry or makes an offer, you&apos;ll see it here.
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-[#e6e8ee]">
                    {data.sellerLeads.map((lead) => {
                      const wa = toWhatsAppNumber(lead.buyerPhone);
                      const typeLabel =
                        lead.actionType === "offer"
                          ? "Offer"
                          : lead.actionType === "inquiry"
                            ? "Inquiry"
                            : lead.actionType === "call_click"
                              ? "Call Click"
                              : lead.actionType === "whatsapp_click"
                                ? "WhatsApp Click"
                                : "Contact Reveal";
                      const typeClass =
                        lead.actionType === "offer"
                          ? "bg-[#fff4e0] text-[#b54708]"
                          : lead.actionType === "inquiry"
                            ? "bg-[#e8f6ef] text-[#0a6b49]"
                            : "bg-[#f4f6fa] text-[#3b4863]";
                      const hasOffer = lead.actionType === "offer" && lead.offerAmount != null;
                      const offerStatusClass =
                        lead.offerStatus === "accepted"
                          ? "bg-[#e8f6ef] text-[#0a6b49]"
                          : lead.offerStatus === "rejected"
                            ? "bg-[#fdecea] text-[#d92d20]"
                            : lead.offerStatus === "countered"
                              ? "bg-[#fff4e0] text-[#b54708]"
                              : "bg-[#eef0f4] text-[#3b4863]";
                      const canRespond =
                        hasOffer &&
                        lead.offerStatus !== "accepted" &&
                        lead.offerStatus !== "rejected";
                      return (
                        <div
                          key={lead.id}
                          className="py-4 flex flex-wrap items-start justify-between gap-4"
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={`text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full ${typeClass}`}
                              >
                                {typeLabel}
                              </span>
                              {hasOffer && (
                                <>
                                  <span className="text-sm font-extrabold text-[#0f1d36]">
                                    Offer: {formatRs(lead.offerAmount)}
                                  </span>
                                  <span
                                    className={`text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full ${offerStatusClass}`}
                                  >
                                    {lead.offerStatus === "none" ? "pending" : lead.offerStatus}
                                  </span>
                                  {lead.offerStatus === "countered" &&
                                    lead.counterAmount != null && (
                                      <span className="text-xs font-bold text-[#b54708]">
                                        Counter: {formatRs(lead.counterAmount)}
                                      </span>
                                    )}
                                </>
                              )}
                              <span className="text-xs text-[#6c7791]">
                                {timeAgo(lead.lastInteractionAt)}
                              </span>
                            </div>
                            <Link
                              href={`/listings/${lead.listingId}`}
                              className="block font-bold text-[#0f1d36] hover:text-[#0f8a5f] mt-1.5"
                            >
                              {lead.listingTitle}
                            </Link>
                            <p className="text-xs text-[#6c7791] mt-0.5">
                              From <b className="text-[#3b4863]">{lead.buyerName}</b> ·{" "}
                              {lead.buyerPhone} · {lead.buyerEmail}
                            </p>
                            {lead.buyerNote && (
                              <p className="text-xs text-[#3b4863] bg-[#f7f8fb] border border-[#e6e8ee] rounded-xl px-3 py-2 mt-2 max-w-xl">
                                &ldquo;{lead.buyerNote}&rdquo;
                              </p>
                            )}
                          </div>
                          <div className="flex flex-col items-start sm:items-end gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <a
                                href={`tel:+${wa}`}
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0f8a5f] text-white text-xs font-bold"
                              >
                                <Phone className="w-3.5 h-3.5" />
                                Call Buyer
                              </a>
                              <a
                                href={`https://wa.me/${wa}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0b1a33] text-white text-xs font-bold"
                              >
                                <MessageCircle className="w-3.5 h-3.5 text-[#3fd69a]" />
                                WhatsApp
                              </a>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                              <select
                                value={lead.leadStatus}
                                disabled={leadActionId === lead.id}
                                onChange={(e) =>
                                  handleLeadAction(lead.id, {
                                    action: "set_status",
                                    leadStatus: e.target.value,
                                  })
                                }
                                aria-label="Lead status"
                                className="border border-[#e6e8ee] rounded-lg px-2.5 py-1.5 text-xs font-bold bg-white outline-none focus:border-[#0f8a5f] disabled:opacity-50"
                              >
                                <option value="new">New lead</option>
                                <option value="contacted">Contacted</option>
                                <option value="closed">Closed</option>
                              </select>

                              {canRespond && (
                                <>
                                  <button
                                    type="button"
                                    disabled={leadActionId === lead.id}
                                    onClick={() =>
                                      handleLeadAction(lead.id, { action: "accept" })
                                    }
                                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0f8a5f] hover:bg-[#0a6b49] text-white text-[11px] font-bold disabled:opacity-50 cursor-pointer"
                                  >
                                    <Check className="w-3.5 h-3.5" />
                                    Accept
                                  </button>
                                  <button
                                    type="button"
                                    disabled={leadActionId === lead.id}
                                    onClick={() =>
                                      handleLeadAction(lead.id, { action: "reject" })
                                    }
                                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#e6e8ee] hover:border-[#d92d20] text-[#d92d20] text-[11px] font-bold disabled:opacity-50 cursor-pointer"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                    Reject
                                  </button>
                                  {counterLeadId === lead.id ? (
                                    <span className="inline-flex items-center gap-1.5">
                                      <input
                                        type="number"
                                        min={1}
                                        value={counterAmount}
                                        onChange={(e) => setCounterAmount(e.target.value)}
                                        placeholder="Counter Rs"
                                        className="w-28 border border-[#e6e8ee] rounded-lg px-2.5 py-1.5 text-xs outline-none focus:border-[#0f8a5f]"
                                      />
                                      <button
                                        type="button"
                                        disabled={
                                          leadActionId === lead.id || !counterAmount.trim()
                                        }
                                        onClick={() =>
                                          handleLeadAction(lead.id, {
                                            action: "counter",
                                            amount: Number(counterAmount),
                                          })
                                        }
                                        className="px-3 py-1.5 rounded-lg bg-[#0b1a33] text-white text-[11px] font-bold disabled:opacity-50 cursor-pointer"
                                      >
                                        Send
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setCounterLeadId(null);
                                          setCounterAmount("");
                                        }}
                                        className="px-2 py-1.5 text-[11px] font-bold text-[#6c7791] cursor-pointer"
                                      >
                                        Cancel
                                      </button>
                                    </span>
                                  ) : (
                                    <button
                                      type="button"
                                      disabled={leadActionId === lead.id}
                                      onClick={() => {
                                        setCounterLeadId(lead.id);
                                        setCounterAmount(
                                          lead.offerAmount ? String(lead.offerAmount) : ""
                                        );
                                      }}
                                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#e6e8ee] hover:border-[#0f8a5f] text-[#3b4863] text-[11px] font-bold disabled:opacity-50 cursor-pointer"
                                    >
                                      <RefreshCw className="w-3.5 h-3.5" />
                                      Counter
                                    </button>
                                  )}
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* SAVED LISTINGS */}
            {tab === "saved" && (
              <div className="bg-white border border-[#e6e8ee] rounded-3xl p-6">
                {data?.savedSearches && data.savedSearches.length > 0 && (
                  <div className="mb-6 pb-6 border-b border-[#e6e8ee]">
                    <h2 className="font-display text-xl font-bold text-[#0f1d36] mb-1">
                      Saved Searches &amp; Price Alerts
                    </h2>
                    <p className="text-sm text-[#6c7791] mb-4">
                      You will get a notification when a matching listing drops in price.
                    </p>
                    <div className="space-y-2">
                      {data.savedSearches.map((search) => (
                        <div
                          key={search.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#e6e8ee] bg-[#f7f8fb] px-3.5 py-2.5"
                        >
                          <Link
                            href={savedSearchHref(search.query)}
                            className="text-sm font-bold text-[#0f1d36] hover:text-[#0f8a5f]"
                          >
                            {search.label}
                          </Link>
                          <div className="flex items-center gap-2">
                            <span className="text-[11px] text-[#6c7791]">
                              Saved {formatShortDate(search.createdAt)}
                            </span>
                            <button
                              type="button"
                              disabled={deletingSearchId === search.id}
                              onClick={() => handleDeleteSavedSearch(search.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#e6e8ee] hover:border-[#d92d20] text-[#d92d20] text-[11px] font-bold disabled:opacity-50 cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                              Remove
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                <h2 className="font-display text-xl font-bold text-[#0f1d36] mb-4">
                  Saved Listings
                </h2>
                {!data?.savedListings.length ? (
                  <p className="text-sm text-[#6c7791]">
                    No saved listings yet. Browse the marketplace and click the heart icon to save items.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {data.savedListings.map((item) => (
                      <Link
                        key={item.id}
                        href={`/listings/${item.id}`}
                        className="border border-[#e6e8ee] rounded-2xl p-4 hover:border-[#0f8a5f] transition"
                      >
                        <span className="text-[11px] font-bold uppercase text-[#0f8a5f]">
                          {getCategory(item.category).shortName}
                          {item.subcategoryName ? ` · ${item.subcategoryName}` : ""}
                        </span>
                        <h3 className="font-bold text-[#0f1d36] mt-1">{item.title}</h3>
                        <p className="text-xs text-[#6c7791] mt-1">{item.city}</p>
                        <p className="font-extrabold text-sm text-[#0f1d36] mt-2">
                          {formatRs(item.price)}
                        </p>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* PACKAGES OR BECOME A SELLER */}
            {tab === "packages" && (
              <div className="space-y-6">
                {user.role === "buyer" ? (
                  <div className="bg-white border border-[#e6e8ee] rounded-3xl p-8 max-w-xl">
                    <h2 className="font-display text-2xl font-extrabold text-[#0f1d36] mb-2">
                      Start selling on FindKero
                    </h2>
                    <p className="text-sm text-[#6c7791] mb-5">
                      Activate Seller Mode on your account for free (Basic package) and start
                      posting your products right away.
                    </p>
                    <form onSubmit={handleBecomeSeller} className="space-y-4">
                      <div>
                        <label className="block text-xs font-bold text-[#3b4863] mb-1">
                          Shop or Business Name (optional)
                        </label>
                        <input
                          value={bizNameInput}
                          onChange={(e) => setBizNameInput(e.target.value)}
                          placeholder="e.g. Bilal Mobile Point"
                          className="w-full border border-[#e6e8ee] rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-[#0f8a5f]"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={activatingSeller}
                        className="bg-[#0f8a5f] hover:bg-[#0a6b49] text-white font-bold px-6 py-3 rounded-xl text-sm cursor-pointer"
                      >
                        {activatingSeller ? "Activating…" : "Activate Seller Account (Free)"}
                      </button>
                    </form>
                  </div>
                ) : (
                  <>
                    <div className="bg-white border border-[#e6e8ee] rounded-3xl p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <p className="text-[11px] font-bold uppercase tracking-wider text-[#6c7791]">
                          Current Plan
                        </p>
                        <div className="flex flex-wrap items-center gap-2 mt-1.5">
                          <b className="font-display text-xl font-extrabold text-[#0f1d36]">
                            {pkg.name}
                          </b>
                          {user.packageTier !== "basic" && user.packageExpiresAt ? (
                            <span
                              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold ${
                                pkgDaysLeft !== null && pkgDaysLeft <= 5
                                  ? "bg-[#fff4e0] text-[#b54708]"
                                  : "bg-[#e8f6ef] text-[#0a6b49]"
                              }`}
                            >
                              Active until {formatShortDate(user.packageExpiresAt)}
                              {pkgDaysLeft !== null
                                ? ` (${pkgDaysLeft <= 0 ? "expiring today" : `${pkgDaysLeft} day${pkgDaysLeft === 1 ? "" : "s"} left`})`
                                : ""}
                            </span>
                          ) : (
                            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#f4f6fa] text-[#3b4863]">
                              Free forever
                            </span>
                          )}
                          {user.packageStatus === "pending_upgrade" && user.requestedPackage && (
                            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#fff4e0] text-[#b54708]">
                              {PACKAGES[user.requestedPackage].name} request pending approval
                            </span>
                          )}
                        </div>
                        {user.packageTier !== "basic" && user.packageExpiresAt && (
                          <p className="text-xs text-[#6c7791] mt-1.5">
                            Renew before expiry to keep your priority placement and {pkg.name}{" "}
                            features.
                          </p>
                        )}
                      </div>
                      {user.packageTier !== "basic" && (
                        <button
                          type="button"
                          onClick={() => openUpgrade(user.packageTier)}
                          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0f8a5f] hover:bg-[#0a6b49] text-white font-bold text-sm transition cursor-pointer"
                        >
                          <RefreshCw className="w-4 h-4" />
                          Renew {pkg.name}
                        </button>
                      )}
                    </div>

                    <div className="grid md:grid-cols-3 gap-5">
                      {(["basic", "featured", "premium"] as PackageTier[]).map((tierKey) => {
                        const p = PACKAGES[tierKey];
                        const isCurrent = user.packageTier === tierKey;
                        return (
                          <div
                            key={p.id}
                            className={`rounded-3xl p-6 border flex flex-col gap-4 ${
                              isCurrent
                                ? "bg-[#0b1a33] text-white border-[#0b1a33]"
                                : "bg-white text-[#0f1d36] border-[#e6e8ee]"
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <h3 className="font-bold text-lg">{p.name}</h3>
                              {isCurrent && (
                                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#3fd69a] text-[#0b1a33]">
                                  CURRENT PLAN
                                </span>
                              )}
                            </div>
                            <div className="font-display text-3xl font-extrabold">
                              {p.priceLabel}
                              {p.priceMonthly > 0 && (
                                <span className="text-xs font-sans font-medium opacity-70 ml-1">
                                  {p.periodLabel}
                                </span>
                              )}
                            </div>
                            {p.priceMonthly > 0 && (
                              <p className="text-[11px] font-semibold -mt-2 opacity-70">
                                or {p.annualLabel}/year (2 months free)
                              </p>
                            )}
                            <ul className="space-y-2 text-sm flex-1">
                              {p.features.map((f) => (
                                <li key={f} className="flex items-start gap-2">
                                  <Check
                                    className={`w-4 h-4 mt-0.5 shrink-0 ${
                                      isCurrent ? "text-[#3fd69a]" : "text-[#0f8a5f]"
                                    }`}
                                  />
                                  <span>{f}</span>
                                </li>
                              ))}
                            </ul>
                            {!isCurrent && p.id !== "basic" && (
                              <button
                                type="button"
                                onClick={() => openUpgrade(p.id)}
                                className="w-full py-3 rounded-xl bg-[#0f8a5f] hover:bg-[#0a6b49] text-white font-bold text-sm cursor-pointer"
                              >
                                Request Upgrade to {p.name}
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    <div className="bg-white border border-[#e6e8ee] rounded-3xl p-6">
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                        <h3 className="font-bold text-base flex items-center gap-2 text-[#0f1d36]">
                          <Megaphone className="w-4 h-4 text-[#0f8a5f]" />
                          Ad Boost &amp; Spotlight Add-ons
                        </h3>
                        <span className="text-xs text-[#6c7791]">
                          Optional promotion for any live listing
                        </span>
                      </div>
                      <p className="text-xs text-[#6c7791] mb-4">
                        Ad Boost pushes a listing to the top of search for 7 days. Spotlight adds
                        it to the Homepage Spotlight carousel. Payment is verified by Admin like
                        package upgrades.
                      </p>

                      {liveListings.length === 0 ? (
                        <p className="text-sm text-[#6c7791]">
                          You need at least one live approved listing to buy an add-on.
                        </p>
                      ) : (
                        <div className="mb-4 max-w-md">
                          <label className="block text-xs font-bold text-[#3b4863] mb-1">
                            Choose listing to promote
                          </label>
                          <select
                            value={selectedPromoteListing?.id ?? ""}
                            onChange={(e) => setPromoteSelectId(e.target.value)}
                            className="w-full border border-[#e6e8ee] rounded-xl px-3.5 py-2.5 text-sm bg-white outline-none focus:border-[#0f8a5f]"
                          >
                            {liveListings.map((listing) => (
                              <option key={listing.id} value={listing.id}>
                                {listing.title}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}

                      <div className="grid md:grid-cols-3 gap-4">
                        {ADDONS.map((addon) => (
                          <div
                            key={addon.id}
                            className="rounded-2xl border border-[#e6e8ee] bg-[#f7f8fb] p-4 flex flex-col gap-2"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <b className="text-sm text-[#0f1d36]">{addon.name}</b>
                              <span className="font-display font-extrabold text-[#0f1d36]">
                                {addon.priceLabel}
                              </span>
                            </div>
                            <p className="text-xs text-[#6c7791] leading-relaxed flex-1">
                              {addon.description}
                            </p>
                            <button
                              type="button"
                              disabled={!selectedPromoteListing}
                              onClick={() => {
                                if (!selectedPromoteListing) {
                                  showToast("You need at least one live approved listing to promote.");
                                  return;
                                }
                                openPromote(
                                  selectedPromoteListing.id,
                                  selectedPromoteListing.title,
                                  addon.id
                                );
                              }}
                              className="w-full py-2.5 rounded-xl bg-[#0b1a33] hover:bg-[#13264a] text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
                            >
                              Promote Listing
                            </button>
                          </div>
                        ))}
                      </div>

                      {data?.addonOrders && data.addonOrders.length > 0 && (
                        <div className="mt-5 pt-5 border-t border-[#e6e8ee]">
                          <h4 className="font-bold text-sm text-[#0f1d36] mb-2">
                            Add-on Purchase History
                          </h4>
                          <div className="divide-y divide-[#e6e8ee] text-sm">
                            {data.addonOrders.map((order) => {
                              const addon = getAddon(order.addonId);
                              return (
                                <div
                                  key={order.id}
                                  className="py-2.5 flex flex-wrap items-center justify-between gap-2"
                                >
                                  <div>
                                    <b className="text-[#0f1d36]">
                                      {addon?.name || order.addonId}
                                    </b>
                                    <span className="text-xs text-[#6c7791]">
                                      {" "}
                                      · {order.listingTitle}
                                    </span>
                                    <span className="block text-[11px] text-[#6c7791]">
                                      {formatShortDate(order.createdAt)} ·{" "}
                                      {order.paymentMethod || "-"} ·{" "}
                                      {order.paymentReference || "no reference"}
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-2">
                                    <b className="text-[#0f1d36]">{formatRs(order.amount)}</b>
                                    <span
                                      className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full uppercase ${
                                        order.status === "approved"
                                          ? "bg-[#e8f6ef] text-[#0a6b49]"
                                          : order.status === "pending"
                                            ? "bg-[#fff4e0] text-[#b54708]"
                                            : "bg-[#fdecea] text-[#d92d20]"
                                      }`}
                                    >
                                      {order.status}
                                    </span>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>

                    {data?.packageRequests && data.packageRequests.length > 0 && (
                      <div className="bg-white border border-[#e6e8ee] rounded-2xl p-6">
                        <h3 className="font-bold text-base mb-3">Package Upgrade Requests</h3>
                        <div className="divide-y divide-[#e6e8ee] text-sm">
                          {data.packageRequests.map((r) => (
                            <div key={r.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                              <div>
                                <span>
                                  Requested <b>{PACKAGES[r.requested_tier].name}</b> ·{" "}
                                  {r.billing_cycle === "annual" ? "Annual" : "Monthly"}
                                  {r.payment_method ? ` via ${r.payment_method}` : ""}
                                  {r.payment_reference ? ` · TID: ${r.payment_reference}` : ""}
                                </span>
                                {r.receipt_url && (
                                  <a
                                    href={r.receipt_url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="ml-2 inline-flex items-center gap-1 text-xs font-bold text-[#0f8a5f] hover:underline"
                                  >
                                    <Receipt className="w-3.5 h-3.5" />
                                    View Receipt
                                  </a>
                                )}
                              </div>
                              <span
                                className={`text-xs font-bold px-2.5 py-0.5 rounded-full uppercase ${
                                  r.status === "approved"
                                    ? "bg-[#e8f6ef] text-[#0a6b49]"
                                    : r.status === "pending"
                                      ? "bg-[#fff4e0] text-[#b54708]"
                                      : "bg-[#fdecea] text-[#d92d20]"
                                }`}
                              >
                                {r.status}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="bg-white border border-[#e6e8ee] rounded-3xl p-6">
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                        <h3 className="font-bold text-base flex items-center gap-2 text-[#0f1d36]">
                          <FileText className="w-4 h-4 text-[#0f8a5f]" />
                          Invoice History
                        </h3>
                        <span className="text-xs text-[#6c7791]">
                          {data?.invoices?.length ?? 0}{" "}
                          {(data?.invoices?.length ?? 0) === 1 ? "invoice" : "invoices"}
                        </span>
                      </div>
                      {!data?.invoices?.length ? (
                        <p className="text-sm text-[#6c7791]">
                          No invoices yet. Invoices appear here after your package payment is
                          approved.
                        </p>
                      ) : (
                        <div className="overflow-x-auto">
                          <table className="w-full min-w-[640px] text-left text-sm">
                            <thead>
                              <tr className="text-[11px] uppercase tracking-wider text-[#6c7791] border-b border-[#e6e8ee]">
                                <th className="py-2.5 pr-3 font-bold">Invoice</th>
                                <th className="py-2.5 pr-3 font-bold">Package</th>
                                <th className="py-2.5 pr-3 font-bold">Billing Period</th>
                                <th className="py-2.5 pr-3 font-bold">Amount</th>
                                <th className="py-2.5 pr-3 font-bold">Status</th>
                                <th className="py-2.5" />
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#e6e8ee]">
                              {data.invoices.map((inv) => (
                                <tr key={inv.id}>
                                  <td className="py-3 pr-3">
                                    <b className="text-[#0f1d36]">{inv.invoiceNo}</b>
                                    <span className="block text-xs text-[#6c7791]">
                                      {formatShortDate(inv.createdAt)}
                                    </span>
                                  </td>
                                  <td className="py-3 pr-3 font-semibold text-[#3b4863]">
                                    {PACKAGES[inv.packageTier].name} ·{" "}
                                    {inv.billingCycle === "annual" ? "Annual" : "Monthly"}
                                  </td>
                                  <td className="py-3 pr-3 text-xs text-[#6c7791]">
                                    {formatShortDate(inv.periodStart)} -{" "}
                                    {formatShortDate(inv.periodEnd)}
                                  </td>
                                  <td className="py-3 pr-3 font-bold text-[#0f1d36]">
                                    {formatRs(inv.amount)}
                                  </td>
                                  <td className="py-3 pr-3">
                                    <span
                                      className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full uppercase ${
                                        inv.status === "paid"
                                          ? "bg-[#e8f6ef] text-[#0a6b49]"
                                          : inv.status === "pending"
                                            ? "bg-[#fff4e0] text-[#b54708]"
                                            : "bg-[#f4f6fa] text-[#6c7791]"
                                      }`}
                                    >
                                      {inv.status}
                                    </span>
                                  </td>
                                  <td className="py-3 text-right">
                                    <Link
                                      href={`/account/invoices/${inv.id}`}
                                      className="inline-flex items-center gap-1 text-xs font-bold text-[#0f8a5f] hover:underline"
                                    >
                                      View
                                      <ExternalLink className="w-3 h-3" />
                                    </Link>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>
            )}

            {/* SELLER ANALYTICS (PRO SELLER & BUSINESS ELITE) */}
            {tab === "analytics" && user.role !== "buyer" && (
              <div className="bg-white border border-[#e6e8ee] rounded-3xl p-6 sm:p-8">
                {user.packageTier === "basic" && user.role !== "admin" ? (
                  <div className="text-center py-8 max-w-md mx-auto">
                    <span className="w-12 h-12 rounded-2xl bg-[#fff4e0] text-[#b54708] grid place-items-center mx-auto mb-3">
                      <Lock className="w-6 h-6" />
                    </span>
                    <h2 className="font-display text-2xl font-extrabold text-[#0f1d36] mb-2">
                      Views, Saves &amp; Lead Analytics is a Pro Seller feature
                    </h2>
                    <p className="text-sm text-[#6c7791] mb-5">
                      Upgrade to Pro Seller (Rs 500/month) or Business Elite to track listing
                      views, saves, buyer reveals, inquiries and offers for every listing.
                    </p>
                    <button
                      type="button"
                      onClick={() => setTab("packages")}
                      className="inline-flex items-center gap-2 bg-[#0b1a33] text-[#ffb627] font-bold px-5 py-3 rounded-xl text-sm cursor-pointer"
                    >
                      <Crown className="w-4 h-4" />
                      View Plans
                    </button>
                  </div>
                ) : (
                  <div>
                    <div className="flex items-center gap-2 mb-5">
                      <Sparkles className="w-5 h-5 text-[#0f8a5f]" />
                      <h2 className="font-display text-2xl font-extrabold text-[#0f1d36]">
                        Seller Analytics
                      </h2>
                    </div>
                    <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
                      <div className="p-5 rounded-2xl bg-[#f7f8fb] border border-[#e6e8ee]">
                        <span className="text-xs font-bold text-[#6c7791] uppercase">Views</span>
                        <b className="font-display text-3xl block mt-1">
                          {data?.sellerAnalytics?.totalViews ?? 0}
                        </b>
                      </div>
                      <div className="p-5 rounded-2xl bg-[#f7f8fb] border border-[#e6e8ee]">
                        <span className="text-xs font-bold text-[#6c7791] uppercase">Saves</span>
                        <b className="font-display text-3xl block mt-1">
                          {data?.sellerAnalytics?.totalSaves ?? 0}
                        </b>
                      </div>
                      <div className="p-5 rounded-2xl bg-[#f7f8fb] border border-[#e6e8ee]">
                        <span className="text-xs font-bold text-[#6c7791] uppercase">
                          Interested Buyers
                        </span>
                        <b className="font-display text-3xl block mt-1">
                          {data?.sellerAnalytics?.totalLeads ?? 0}
                        </b>
                      </div>
                      <div className="p-5 rounded-2xl bg-[#f7f8fb] border border-[#e6e8ee]">
                        <span className="text-xs font-bold text-[#6c7791] uppercase">Reveals</span>
                        <b className="font-display text-3xl block mt-1">
                          {data?.sellerAnalytics?.totalReveals ?? 0}
                        </b>
                      </div>
                      <div className="p-5 rounded-2xl bg-[#f7f8fb] border border-[#e6e8ee]">
                        <span className="text-xs font-bold text-[#6c7791] uppercase">Offers</span>
                        <b className="font-display text-3xl block mt-1">
                          {data?.sellerAnalytics?.totalOffers ?? 0}
                        </b>
                      </div>
                    </div>

                    <h3 className="font-bold text-sm text-[#3b4863] mb-3">Breakdown by Listing</h3>
                    {!data?.sellerAnalytics?.byListing.length ? (
                      <p className="text-sm text-[#6c7791]">No listings to analyze yet.</p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full min-w-[620px] text-left text-sm">
                          <thead>
                            <tr className="text-[11px] uppercase tracking-wider text-[#6c7791] border-b border-[#e6e8ee]">
                              <th className="py-2.5 pr-3 font-bold">Listing</th>
                              <th className="py-2.5 pr-3 font-bold">Views</th>
                              <th className="py-2.5 pr-3 font-bold">Saves</th>
                              <th className="py-2.5 pr-3 font-bold">Leads</th>
                              <th className="py-2.5 pr-3 font-bold">Reveals</th>
                              <th className="py-2.5 font-bold">Offers</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#e6e8ee]">
                            {data.sellerAnalytics.byListing.map((row) => (
                              <tr key={row.id}>
                                <td className="py-3 pr-3 font-semibold text-[#0f1d36]">
                                  {row.title}
                                </td>
                                <td className="py-3 pr-3 font-bold text-[#3b4863]">
                                  {row.viewsCount}
                                </td>
                                <td className="py-3 pr-3 font-bold text-[#3b4863]">
                                  {row.savesCount}
                                </td>
                                <td className="py-3 pr-3 font-bold text-[#0f1d36]">
                                  {row.leadsCount}
                                </td>
                                <td className="py-3 pr-3 font-bold text-[#0f1d36]">
                                  {row.revealsCount}
                                </td>
                                <td className="py-3 font-bold text-[#0f1d36]">
                                  {row.offersCount}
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
            )}
          </>
        )}
      </main>
      </div>

      {/* ADD / EDIT LISTING MODAL */}
      {editorOpen && (
        <div className="fixed inset-0 z-50 bg-[#0b1a33]/65 backdrop-blur-xs flex items-start justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleSaveListing}
            className="bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-8 my-auto shadow-2xl"
          >
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-2xl font-extrabold text-[#0f1d36]">
                {editing ? "Edit Listing" : "Add New Listing"}
              </h2>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="p-2 rounded-xl hover:bg-[#f7f8fb]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {editing?.status === "approved" && user.role !== "admin" && (
              <div className="mb-4 p-3 rounded-xl bg-[#fff4e0] text-[#b54708] text-xs font-semibold">
                Note: Updating a live listing sends it back for quick Admin review before re-publishing.
              </div>
            )}

            <div className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-[#3b4863] mb-1">
                  Product / Business Title *
                </label>
                <input
                  required
                  maxLength={140}
                  value={fTitle}
                  onChange={(e) => setFTitle(e.target.value)}
                  placeholder="e.g. iPhone 14 Pro 256GB PTA Approved"
                  className="w-full border border-[#e6e8ee] rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-[#0f8a5f]"
                />
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#3b4863] mb-1">Category *</label>
                  <ModernSelect
                    value={fCategory}
                    onChange={(nextCategory) => {
                      setFCategory(nextCategory);
                      setFSubcategory("");
                      setFAttributes((prev) => {
                        const allowed = new Set(
                          getCategoryAttributes(nextCategory).map((def) => def.key)
                        );
                        const kept: Record<string, string> = {};
                        for (const [key, value] of Object.entries(prev)) {
                          if (allowed.has(key)) kept[key] = value;
                        }
                        return kept;
                      });
                    }}
                    ariaLabel="Category"
                    className="w-full border border-[#e6e8ee] rounded-xl px-3.5 py-2.5 text-sm bg-white text-[#0f1d36] font-medium hover:border-[#c5cad6] focus-within:border-[#0f8a5f] transition"
                    options={majorCategoryOptions.map((c) => ({ value: c.id, label: c.name }))}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#3b4863] mb-1">Subcategory *</label>
                  <ModernSelect
                    value={fSubcategory}
                    onChange={setFSubcategory}
                    ariaLabel="Subcategory"
                    className="w-full border border-[#e6e8ee] rounded-xl px-3.5 py-2.5 text-sm bg-white text-[#0f1d36] font-medium hover:border-[#c5cad6] focus-within:border-[#0f8a5f] transition"
                    options={[
                      { value: "", label: "Select subcategory" },
                      ...subcategoryOptions.map((c) => ({ value: c.id, label: c.name })),
                    ]}
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#3b4863] mb-1">City *</label>
                  <ModernSelect
                    value={fCity}
                    onChange={setFCity}
                    ariaLabel="City"
                    className="w-full border border-[#e6e8ee] rounded-xl px-3.5 py-2.5 text-sm bg-white text-[#0f1d36] font-medium hover:border-[#c5cad6] focus-within:border-[#0f8a5f] transition"
                    options={cityOptions.map((c) => ({ value: c.name, label: c.name }))}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#3b4863] mb-1">Type</label>
                  <ModernSelect
                    value={fCondition}
                    onChange={(value) => setFCondition(value as typeof fCondition)}
                    ariaLabel="Listing type"
                    className="w-full border border-[#e6e8ee] rounded-xl px-3.5 py-2.5 text-sm bg-white text-[#0f1d36] font-medium hover:border-[#c5cad6] focus-within:border-[#0f8a5f] transition"
                    options={[
                      { value: "new", label: "New Product" },
                      { value: "used", label: "Used / Pre-owned" },
                      { value: "service", label: "Service / Job / Rental" },
                    ]}
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#3b4863] mb-1">
                    Area / Neighbourhood
                  </label>
                  <input
                    value={fArea}
                    onChange={(e) => setFArea(e.target.value)}
                    placeholder="e.g. Gulshan-e-Iqbal"
                    className="w-full border border-[#e6e8ee] rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-[#0f8a5f]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#3b4863] mb-1">
                    Seller Phone / WhatsApp *
                  </label>
                  <input
                    required
                    value={fPhone}
                    onChange={(e) => setFPhone(e.target.value)}
                    placeholder="03xx-xxxxxxx"
                    className="w-full border border-[#e6e8ee] rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-[#0f8a5f]"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#3b4863] mb-1">
                    Price in Rs (optional)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={fPrice}
                    onChange={(e) => setFPrice(e.target.value)}
                    placeholder="e.g. 45000"
                    className="w-full border border-[#e6e8ee] rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-[#0f8a5f]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#3b4863] mb-1">
                    Unit / Label (optional)
                  </label>
                  <input
                    value={fUnit}
                    onChange={(e) => setFUnit(e.target.value)}
                    placeholder="e.g. /month, Box pack, per visit"
                    className="w-full border border-[#e6e8ee] rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-[#0f8a5f]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#3b4863] mb-1">Description</label>
                <textarea
                  rows={3}
                  maxLength={2000}
                  value={fDesc}
                  onChange={(e) => setFDesc(e.target.value)}
                  placeholder="Describe specs, condition, warranty, or delivery details…"
                  className="w-full border border-[#e6e8ee] rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-[#0f8a5f]"
                />
              </div>

              {/* Dynamic Category Specifications */}
              {getCategoryAttributes(fCategory).length > 0 && (
                <div>
                  <label className="block text-xs font-bold text-[#3b4863]">
                    {categoryOptions.find((c) => c.id === fCategory)?.name ?? getCategory(fCategory).name} Specifications (optional)
                  </label>
                  <p className="text-[11px] text-[#6c7791] mb-2">
                    These details appear in a structured specs grid on your listing page.
                  </p>
                  <div className="grid sm:grid-cols-2 gap-3">
                    {getCategoryAttributes(fCategory).map((def) => (
                      <div key={def.key}>
                        <label className="block text-[11px] font-bold text-[#3b4863] mb-1">
                          {def.label}
                        </label>
                        {def.options ? (
                          <ModernSelect
                            value={fAttributes[def.key] ?? ""}
                            onChange={(value) =>
                              setFAttributes((prev) => ({ ...prev, [def.key]: value }))
                            }
                            ariaLabel={def.label}
                            className="w-full border border-[#e6e8ee] rounded-xl px-3.5 py-2 text-sm bg-white text-[#0f1d36] hover:border-[#c5cad6] focus-within:border-[#0f8a5f] transition"
                            options={[
                              { value: "", label: def.placeholder },
                              ...def.options.map((opt) => ({ value: opt, label: opt })),
                            ]}
                          />
                        ) : (
                          <input
                            value={fAttributes[def.key] ?? ""}
                            onChange={(e) =>
                              setFAttributes((prev) => ({ ...prev, [def.key]: e.target.value }))
                            }
                            placeholder={def.placeholder}
                            maxLength={180}
                            className="w-full border border-[#e6e8ee] rounded-xl px-3.5 py-2 text-sm outline-none focus:border-[#0f8a5f]"
                          />
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Photos */}
              <div>
                <label className="block text-xs font-bold text-[#3b4863] mb-1.5">
                  Photos (up to {PACKAGES[user.packageTier].maxImages}, first image is cover)
                </label>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
                  {fImages.map((url, idx) => (
                    <div
                      key={url}
                      className="relative aspect-square rounded-xl overflow-hidden bg-[#f7f8fb] border border-[#e6e8ee]"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={url} alt="" className="w-full h-full object-cover" />
                      {idx === 0 && (
                        <span className="absolute left-1 bottom-1 bg-[#ffb627] text-[#0b1a33] text-[10px] font-extrabold px-1.5 py-0.5 rounded-full">
                          COVER
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => setFImages((prev) => prev.filter((_, i) => i !== idx))}
                        className="absolute top-1 right-1 w-6 h-6 rounded-full bg-[#0b1a33]/80 text-white grid place-items-center cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                  {fImages.length < PACKAGES[user.packageTier].maxImages && (
                    <label className="aspect-square rounded-xl border-2 border-dashed border-[#c5cad6] hover:border-[#0f8a5f] flex flex-col items-center justify-center text-xs font-semibold text-[#6c7791] cursor-pointer bg-[#fafbfc]">
                      <ImagePlus className="w-5 h-5 mb-1" />
                      <span>{uploadingPhotos ? "Uploading…" : "Add"}</span>
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        onChange={handlePhotoUpload}
                        className="hidden"
                      />
                    </label>
                  )}
                </div>
                {user.packageTier === "basic" && (
                  <p className="text-[11px] text-[#6c7791] mt-1.5">
                    Basic plan allows 1 photo per listing.{" "}
                    <button
                      type="button"
                      onClick={() => {
                        setEditorOpen(false);
                        setTab("packages");
                      }}
                      className="font-bold text-[#0f8a5f] hover:underline cursor-pointer"
                    >
                      Upgrade to Pro Seller
                    </button>{" "}
                    to add up to 6 photos and video.
                  </p>
                )}
              </div>

              {/* Product Video (Optional) */}
              {PACKAGES[user.packageTier].videoAllowed ? (
                <div>
                  <label className="block text-xs font-bold text-[#3b4863] mb-1.5">
                    Product Video (optional, paste YouTube link or upload MP4/WebM up to 25MB)
                  </label>
                  <div className="flex flex-wrap gap-2">
                    <input
                      value={fVideoUrl}
                      onChange={(e) => setFVideoUrl(e.target.value)}
                      placeholder="https://www.youtube.com/watch?v=... or upload video"
                      className="flex-1 min-w-[200px] border border-[#e6e8ee] rounded-xl px-3.5 py-2 text-sm outline-none focus:border-[#0f8a5f]"
                    />
                    <label className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#e6e8ee] hover:border-[#0f8a5f] text-xs font-bold text-[#0f1d36] cursor-pointer bg-[#fafbfc]">
                      <span>{uploadingVideo ? "Uploading…" : "Upload Video"}</span>
                      <input
                        type="file"
                        accept="video/mp4,video/webm"
                        onChange={handleVideoUpload}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>
              ) : (
                <div className="p-4 rounded-2xl bg-[#fff4e0]/60 border border-[#ffb627]/30 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold text-[#b54708]">
                      Product video is a paid feature
                    </p>
                    <p className="text-[11px] text-[#6c7791] mt-0.5">
                      Upgrade to Pro Seller or Business Elite to add a product video.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setEditorOpen(false);
                      setTab("packages");
                    }}
                    className="px-4 py-2 rounded-xl bg-[#0b1a33] text-white text-xs font-bold cursor-pointer"
                  >
                    View Plans
                  </button>
                </div>
              )}

              {formError && (
                <div className="bg-[#fdecea] text-[#d92d20] text-xs font-semibold p-3 rounded-xl">
                  {formError}
                </div>
              )}

              <div className="flex justify-end gap-2.5 pt-3">
                <button
                  type="button"
                  onClick={() => setEditorOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-[#e6e8ee] text-sm font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingListing || uploadingPhotos || uploadingVideo}
                  className="px-5 py-2.5 rounded-xl bg-[#0f8a5f] hover:bg-[#0a6b49] disabled:opacity-60 text-white text-sm font-bold cursor-pointer"
                >
                  {savingListing ? "Saving…" : editing ? "Save Changes" : "Submit Listing"}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* PACKAGE UPGRADE MODAL (MANUAL BANK / WALLET TRANSFER + RECEIPT SCREENSHOT) */}
      {upgradeTier && (
        <div className="fixed inset-0 z-50 bg-[#0b1a33]/65 backdrop-blur-xs flex items-start justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleRequestUpgrade}
            className="bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-8 my-auto shadow-2xl space-y-5"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-2xl font-extrabold text-[#0f1d36]">
                  {upgradeTier === user.packageTier ? "Renew" : "Upgrade to"}{" "}
                  {PACKAGES[upgradeTier].name} (
                  {billingCycle === "annual"
                    ? `${PACKAGES[upgradeTier].annualLabel}/year`
                    : `${PACKAGES[upgradeTier].priceLabel}/month`}
                  )
                </h3>
                <p className="text-xs text-[#6c7791] mt-1">
                  Transfer{" "}
                  <b>
                    {billingCycle === "annual"
                      ? PACKAGES[upgradeTier].annualLabel
                      : PACKAGES[upgradeTier].priceLabel}
                  </b>{" "}
                  to any of the official accounts below, then upload your payment receipt
                  screenshot for Admin approval.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setUpgradeTier(null);
                  setUpgradeError(null);
                }}
                className="p-2 rounded-xl hover:bg-[#f7f8fb] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 p-1.5 bg-[#f7f8fb] border border-[#e6e8ee] rounded-2xl w-fit">
              {(["monthly", "annual"] as BillingCycle[]).map((cycle) => (
                <button
                  key={cycle}
                  type="button"
                  onClick={() => setBillingCycle(cycle)}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                    billingCycle === cycle
                      ? "bg-[#0b1a33] text-white"
                      : "text-[#3b4863] hover:bg-white"
                  }`}
                >
                  {cycle === "monthly"
                    ? `Monthly - ${PACKAGES[upgradeTier].priceLabel}/month`
                    : `Annual - ${PACKAGES[upgradeTier].annualLabel}/year (2 months free)`}
                </button>
              ))}
            </div>

            {/* Official Payment Accounts */}
            <div>
              <label className="block text-xs font-extrabold uppercase tracking-wider text-[#0f8a5f] mb-2">
                1. Select Payment Account &amp; Transfer{" "}
                {billingCycle === "annual"
                  ? PACKAGES[upgradeTier].annualLabel
                  : PACKAGES[upgradeTier].priceLabel}
              </label>
              <div className="grid sm:grid-cols-2 gap-2.5 max-h-64 overflow-y-auto pr-1">
                {PAYMENT_ACCOUNTS.map((acc) => {
                  const selected = payMethod === acc.bankName;
                  return (
                    <div
                      key={acc.id}
                      onClick={() => setPayMethod(acc.bankName)}
                      className={`p-3.5 rounded-2xl border transition cursor-pointer ${
                        selected
                          ? "border-[#0f8a5f] bg-[#e8f6ef]"
                          : "border-[#e6e8ee] bg-[#fafbfc] hover:border-[#c5cad6]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#0f1d36]">
                          <Landmark className="w-3.5 h-3.5 text-[#0f8a5f]" />
                          {acc.bankName}
                        </span>
                        {selected && (
                          <span className="text-[10px] font-bold bg-[#0f8a5f] text-white px-2 py-0.5 rounded-full">
                            Selected
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#3b4863]">
                        Title: <b>{acc.title}</b>
                      </p>
                      <div className="flex items-center justify-between gap-2 mt-1">
                        <span className="text-xs font-mono font-bold text-[#0f1d36]">
                          Acc: {acc.accountNumber}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            navigator.clipboard?.writeText(acc.accountNumber);
                            showToast(`${acc.bankName} account copied`);
                          }}
                          className="text-[11px] font-bold text-[#0f8a5f] inline-flex items-center gap-0.5 hover:underline cursor-pointer"
                        >
                          <Copy className="w-3 h-3" />
                          Copy
                        </button>
                      </div>
                      {acc.iban && (
                        <div className="flex items-center justify-between gap-2 mt-0.5">
                          <span className="text-[11px] font-mono text-[#6c7791] truncate">
                            IBAN: {acc.iban}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              navigator.clipboard?.writeText(acc.iban!);
                              showToast(`${acc.bankName} IBAN copied`);
                            }}
                            className="text-[11px] font-bold text-[#0f8a5f] inline-flex items-center gap-0.5 hover:underline cursor-pointer shrink-0"
                          >
                            <Copy className="w-3 h-3" />
                            Copy
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Receipt Screenshot Upload */}
            <div>
              <label className="block text-xs font-extrabold uppercase tracking-wider text-[#0f8a5f] mb-2">
                2. Upload Payment Receipt Screenshot *
              </label>
              {receiptUrl ? (
                <div className="flex items-center gap-4 p-3 rounded-2xl border border-[#0f8a5f] bg-[#e8f6ef]/60">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={receiptUrl}
                    alt="Payment receipt"
                    className="w-20 h-20 object-cover rounded-xl border border-[#e6e8ee]"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold text-[#0a6b49]">Receipt uploaded successfully</p>
                    <button
                      type="button"
                      onClick={() => setReceiptUrl("")}
                      className="text-xs font-bold text-[#d92d20] hover:underline mt-1 cursor-pointer"
                    >
                      Remove &amp; upload another
                    </button>
                  </div>
                </div>
              ) : (
                <label className="flex flex-col items-center justify-center border-2 border-dashed border-[#c5cad6] hover:border-[#0f8a5f] rounded-2xl p-5 bg-[#fafbfc] cursor-pointer text-center">
                  <Upload className="w-6 h-6 text-[#0f8a5f] mb-1.5" />
                  <span className="text-xs font-bold text-[#0f1d36]">
                    {uploadingReceipt
                      ? "Uploading receipt screenshot…"
                      : "Click to upload payment screenshot (JPG, PNG, WebP)"}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleReceiptUpload}
                    className="hidden"
                  />
                </label>
              )}
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#3b4863] mb-1">
                  Transaction / Reference ID (optional)
                </label>
                <input
                  value={payRef}
                  onChange={(e) => setPayRef(e.target.value)}
                  placeholder="e.g. TID / TRX-981234"
                  className="w-full border border-[#e6e8ee] rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-[#0f8a5f]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#3b4863] mb-1">
                  Notes (optional)
                </label>
                <input
                  value={payNotes}
                  onChange={(e) => setPayNotes(e.target.value)}
                  placeholder="Any message for Admin…"
                  className="w-full border border-[#e6e8ee] rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-[#0f8a5f]"
                />
              </div>
            </div>

            {upgradeError && (
              <div className="bg-[#fdecea] text-[#d92d20] text-xs font-semibold p-3 rounded-xl">
                {upgradeError}
              </div>
            )}

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => {
                  setUpgradeTier(null);
                  setUpgradeError(null);
                }}
                className="px-4 py-2.5 rounded-xl border border-[#e6e8ee] text-sm font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submittingUpgrade || uploadingReceipt}
                className="px-6 py-2.5 rounded-xl bg-[#0f8a5f] hover:bg-[#0a6b49] disabled:opacity-60 text-white text-sm font-bold cursor-pointer"
              >
                {submittingUpgrade
                  ? "Submitting…"
                  : upgradeTier === user.packageTier
                    ? "Submit Renewal Request"
                    : "Submit Upgrade Request"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* PROMOTE LISTING MODAL (AD BOOST / SPOTLIGHT ADD-ON) */}
      {promoteTarget && activePromoteAddon && (
        <div className="fixed inset-0 z-50 bg-[#0b1a33]/65 backdrop-blur-xs flex items-start justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleRequestAddon}
            className="bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-8 my-auto shadow-2xl space-y-5"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-2xl font-extrabold text-[#0f1d36]">
                  Promote Listing
                </h3>
                <p className="text-xs text-[#6c7791] mt-1 line-clamp-2">
                  {promoteTarget.listingTitle}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setPromoteTarget(null);
                  setPromoError(null);
                }}
                className="p-2 rounded-xl hover:bg-[#f7f8fb] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-extrabold uppercase tracking-wider text-[#0f8a5f] mb-2">
                1. Select Add-on *
              </label>
              <div className="grid sm:grid-cols-3 gap-2.5">
                {ADDONS.map((addon) => {
                  const selected = promoteTarget.addonId === addon.id;
                  return (
                    <button
                      key={addon.id}
                      type="button"
                      onClick={() =>
                        setPromoteTarget({ ...promoteTarget, addonId: addon.id })
                      }
                      className={`text-left p-3.5 rounded-2xl border transition cursor-pointer ${
                        selected
                          ? "border-[#0f8a5f] bg-[#e8f6ef]"
                          : "border-[#e6e8ee] bg-[#fafbfc] hover:border-[#c5cad6]"
                      }`}
                    >
                      <b className="block text-xs font-extrabold text-[#0f1d36]">
                        {addon.name}
                      </b>
                      <span className="block font-display text-lg font-extrabold text-[#0f1d36] mt-1">
                        {addon.priceLabel}
                      </span>
                      <span className="block text-[11px] text-[#6c7791] mt-0.5 leading-relaxed">
                        {addon.days} days ·{" "}
                        {addon.type === "boost" ? "Top of search" : "Homepage Spotlight"}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-extrabold uppercase tracking-wider text-[#0f8a5f] mb-2">
                2. Select Payment Account &amp; Transfer {activePromoteAddon.priceLabel}
              </label>
              <div className="grid sm:grid-cols-2 gap-2.5 max-h-56 overflow-y-auto pr-1">
                {PAYMENT_ACCOUNTS.map((acc) => {
                  const selected = promoPayMethod === acc.bankName;
                  return (
                    <div
                      key={acc.id}
                      onClick={() => setPromoPayMethod(acc.bankName)}
                      className={`p-3 rounded-2xl border transition cursor-pointer ${
                        selected
                          ? "border-[#0f8a5f] bg-[#e8f6ef]"
                          : "border-[#e6e8ee] bg-[#fafbfc] hover:border-[#c5cad6]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#0f1d36]">
                          <Landmark className="w-3.5 h-3.5 text-[#0f8a5f]" />
                          {acc.bankName}
                        </span>
                        {selected && (
                          <span className="text-[10px] font-bold bg-[#0f8a5f] text-white px-2 py-0.5 rounded-full">
                            Selected
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#3b4863]">
                        Title: <b>{acc.title}</b>
                      </p>
                      <p className="text-xs font-mono font-bold text-[#0f1d36] mt-0.5">
                        Acc: {acc.accountNumber}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-extrabold uppercase tracking-wider text-[#0f8a5f] mb-2">
                3. Upload Payment Receipt Screenshot *
              </label>
              {promoReceiptUrl ? (
                <div className="flex items-center gap-4 p-3 rounded-2xl border border-[#0f8a5f] bg-[#e8f6ef]/60">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={promoReceiptUrl}
                    alt="Payment receipt"
                    className="w-16 h-16 object-cover rounded-xl border border-[#e6e8ee]"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold text-[#0a6b49]">Receipt uploaded</p>
                    <button
                      type="button"
                      onClick={() => setPromoReceiptUrl("")}
                      className="text-xs font-bold text-[#d92d20] hover:underline mt-1 cursor-pointer"
                    >
                      Remove &amp; upload another
                    </button>
                  </div>
                </div>
              ) : (
                <label className="flex flex-col items-center justify-center border-2 border-dashed border-[#c5cad6] hover:border-[#0f8a5f] rounded-2xl p-4 bg-[#fafbfc] cursor-pointer text-center">
                  <Upload className="w-5 h-5 text-[#0f8a5f] mb-1" />
                  <span className="text-xs font-bold text-[#0f1d36]">
                    {uploadingPromoReceipt
                      ? "Uploading receipt…"
                      : "Click to upload payment screenshot (JPG, PNG, WebP)"}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handlePromoReceiptUpload}
                    className="hidden"
                  />
                </label>
              )}
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#3b4863] mb-1">
                  Transaction / Reference ID (optional)
                </label>
                <input
                  value={promoRef}
                  onChange={(e) => setPromoRef(e.target.value)}
                  placeholder="e.g. TID / TRX-981234"
                  className="w-full border border-[#e6e8ee] rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-[#0f8a5f]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#3b4863] mb-1">
                  Notes (optional)
                </label>
                <input
                  value={promoNotes}
                  onChange={(e) => setPromoNotes(e.target.value)}
                  placeholder="Any message for Admin…"
                  className="w-full border border-[#e6e8ee] rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-[#0f8a5f]"
                />
              </div>
            </div>

            {promoError && (
              <div className="bg-[#fdecea] text-[#d92d20] text-xs font-semibold p-3 rounded-xl">
                {promoError}
              </div>
            )}

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => {
                  setPromoteTarget(null);
                  setPromoError(null);
                }}
                className="px-4 py-2.5 rounded-xl border border-[#e6e8ee] text-sm font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={promoSubmitting || uploadingPromoReceipt}
                className="px-6 py-2.5 rounded-xl bg-[#0f8a5f] hover:bg-[#0a6b49] disabled:opacity-60 text-white text-sm font-bold cursor-pointer"
              >
                {promoSubmitting ? "Submitting…" : "Submit Add-on Payment"}
              </button>
            </div>
          </form>
        </div>
      )}

      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-[#0b1a33] text-white px-5 py-3 rounded-xl shadow-xl font-semibold text-sm">
          {toast}
        </div>
      )}
    </div>
  );
}
