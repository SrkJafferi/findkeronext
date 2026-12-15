"use client";

import { useCallback, useEffect, useState } from "react";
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
  MessageCircle,
  MessageSquareText,
  Package,
  PackageCheck,
  Phone,
  Plus,
  Receipt,
  RefreshCw,
  Sparkles,
  Store,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import type { SessionUser } from "@/lib/auth";
import { getCategoryAttributes } from "@/lib/attributes";
import {
  CATEGORIES,
  CITIES,
  PACKAGES,
  PAYMENT_ACCOUNTS,
  formatRs,
  getCategory,
  timeAgo,
  toWhatsAppNumber,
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
  phone: string;
  packageTier: string;
  sellerName: string;
  actionType: string;
  buyerNote: string | null;
  offerAmount: number | null;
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
  leadStatus: string;
  revealCount: number;
  createdAt: string;
  lastInteractionAt: string;
}

interface PackageRequestRow {
  id: string;
  requested_tier: PackageTier;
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
  byListing: Array<{
    id: string;
    title: string;
    leadsCount: number;
    revealsCount: number;
  }>;
}

interface InvoiceRow {
  id: string;
  invoiceNo: string;
  packageTier: PackageTier;
  amount: number;
  paymentMethod: string | null;
  paymentReference: string | null;
  periodStart: string;
  periodEnd: string;
  status: string;
  createdAt: string;
}

interface OverviewResponse {
  user: SessionUser;
  myListings: PublicListing[];
  savedListings: PublicListing[];
  contactedListings: ContactedItem[];
  sellerLeads: SellerLeadItem[];
  packageRequests: PackageRequestRow[];
  invoices: InvoiceRow[];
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
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<
    "listings" | "store" | "leads" | "contacted" | "saved" | "packages" | "analytics"
  >(
    initialTabParam === "packages"
      ? "packages"
      : initialTabParam === "saved"
        ? "saved"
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
  const [fCategory, setFCategory] = useState("mobiles");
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

  // Seller activation state
  const [bizNameInput, setBizNameInput] = useState("");
  const [activatingSeller, setActivatingSeller] = useState(false);

  const [toast, setToast] = useState<string | null>(null);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast((p) => (p === msg ? null : p)), 3200);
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

  function openEditor(item: PublicListing | null) {
    setEditing(item);
    setFTitle(item?.title || "");
    setFCategory(item?.category || "mobiles");
    setFCity(item?.city || user.city || "Karachi");
    setFArea(item?.area || "");
    setFPhone(item?.phone || user.phone || "");
    setFPrice(item?.price != null ? String(item.price) : "");
    setFUnit(item?.unit || "");
    setFCondition(item?.itemCondition || "new");
    setFDesc(item?.description || "");
    setFAttributes(item?.attributes || {});
    setFImages(item?.images || []);
    setFVideoUrl(item?.videoUrl || "");
    setFormError(null);
    setEditorOpen(true);
  }

  async function handlePhotoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    if (!files.length) return;
    const available = 6 - fImages.length;
    if (available <= 0) {
      showToast("Maximum 6 photos allowed per listing.");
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
      setFImages((prev) => [...prev, ...json.urls].slice(0, 6));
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
    setSavingListing(true);
    setFormError(null);
    try {
      const payload = {
        title: fTitle,
        category: fCategory,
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
        showToast(json.message || "Upgrade request submitted!");
        await loadOverview();
      } else {
        setUpgradeError(json.error || "Request failed.");
      }
    } finally {
      setSubmittingUpgrade(false);
    }
  }

  const pkg = PACKAGES[user.packageTier];
  const activeListingsCount =
    data?.myListings.filter((l) => l.status === "approved" || l.status === "pending").length ?? 0;
  const pkgDaysLeft = daysLeftUntil(user.packageExpiresAt);

  return (
    <div className="min-h-screen flex flex-col bg-[#f4f6fa]">
      <Navbar user={user} />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 w-full flex-1">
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
                  Upgrade to {user.requestedPackage.toUpperCase()} pending approval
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

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-1.5 bg-white border border-[#e6e8ee] rounded-2xl p-1.5 mb-6 w-fit">
          {user.role !== "buyer" && (
            <button
              type="button"
              onClick={() => setTab("listings")}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition cursor-pointer ${
                tab === "listings" ? "bg-[#0b1a33] text-white" : "text-[#3b4863] hover:bg-[#f7f8fb]"
              }`}
            >
              <Store className="w-4 h-4" />
              My Listings ({data?.myListings.length ?? 0})
            </button>
          )}

          {user.role !== "buyer" && (
            <button
              type="button"
              onClick={() => setTab("store")}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition cursor-pointer ${
                tab === "store" ? "bg-[#0b1a33] text-white" : "text-[#3b4863] hover:bg-[#f7f8fb]"
              }`}
            >
              <Store className="w-4 h-4" />
              Store Profile
            </button>
          )}

          <button
            type="button"
            onClick={() => setTab("contacted")}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition cursor-pointer ${
              tab === "contacted" ? "bg-[#0b1a33] text-white" : "text-[#3b4863] hover:bg-[#f7f8fb]"
            }`}
          >
            <Phone className="w-4 h-4" />
            Contacted Sellers ({data?.contactedListings.length ?? 0})
          </button>

          {user.role !== "buyer" && (
            <button
              type="button"
              onClick={() => setTab("leads")}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition cursor-pointer ${
                tab === "leads" ? "bg-[#0b1a33] text-white" : "text-[#3b4863] hover:bg-[#f7f8fb]"
              }`}
            >
              <HandCoins className="w-4 h-4" />
              Buyer Inquiries &amp; Offers ({data?.sellerLeads?.length ?? 0})
            </button>
          )}

          <button
            type="button"
            onClick={() => setTab("saved")}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition cursor-pointer ${
              tab === "saved" ? "bg-[#0b1a33] text-white" : "text-[#3b4863] hover:bg-[#f7f8fb]"
            }`}
          >
            <Heart className="w-4 h-4" />
            Saved ({data?.savedListings.length ?? 0})
          </button>

          <button
            type="button"
            onClick={() => setTab("packages")}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition cursor-pointer ${
              tab === "packages" ? "bg-[#0b1a33] text-white" : "text-[#3b4863] hover:bg-[#f7f8fb]"
            }`}
          >
            <Package className="w-4 h-4" />
            {user.role === "buyer" ? "Become a Seller" : "Packages"}
          </button>

          {user.role !== "buyer" && (
            <button
              type="button"
              onClick={() => setTab("analytics")}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition cursor-pointer ${
                tab === "analytics" ? "bg-[#0b1a33] text-white" : "text-[#3b4863] hover:bg-[#f7f8fb]"
              }`}
            >
              <BarChart3 className="w-4 h-4" />
              Lead Analytics
            </button>
          )}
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
                              {cat.shortName} · {item.area ? `${item.area}, ` : ""}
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

                            <div className="mt-auto pt-3 flex flex-wrap gap-2">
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

            {/* CONTACTED SELLERS (REVEALED NUMBERS) */}
            {tab === "contacted" && (
              <div className="bg-white border border-[#e6e8ee] rounded-3xl p-6">
                <h2 className="font-display text-xl font-bold text-[#0f1d36] mb-1">
                  Unlocked Seller Contacts
                </h2>
                <p className="text-sm text-[#6c7791] mb-5">
                  Every seller number you reveal is saved here so you can easily follow up.
                </p>

                {!data?.contactedListings.length ? (
                  <div className="border border-dashed border-[#c5cad6] rounded-2xl p-10 text-center">
                    <p className="text-sm text-[#6c7791] mb-4">
                      You haven&apos;t revealed any seller numbers yet.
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
                      const wa = toWhatsAppNumber(lead.phone);
                      return (
                        <div
                          key={lead.leadId}
                          className="py-4 flex flex-wrap items-center justify-between gap-4"
                        >
                          <div>
                            <Link
                              href={`/listings/${lead.listingId}`}
                              className="font-bold text-[#0f1d36] hover:text-[#0f8a5f]"
                            >
                              {lead.title}
                            </Link>
                            <p className="text-xs text-[#6c7791] mt-0.5">
                              Seller: <b className="text-[#3b4863]">{lead.sellerName}</b> ·{" "}
                              {lead.city} · {formatRs(lead.price)} · Unlocked{" "}
                              {timeAgo(lead.lastInteractionAt)}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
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
                  here. You also get an email alert when a buyer sends an inquiry or offer.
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
                              {lead.offerAmount != null && (
                                <span className="text-sm font-extrabold text-[#0f1d36]">
                                  Offer: {formatRs(lead.offerAmount)}
                                </span>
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
                              {user.requestedPackage.toUpperCase()} request pending approval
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
                          onClick={() => setUpgradeTier(user.packageTier)}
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
                                onClick={() => setUpgradeTier(p.id)}
                                className="w-full py-3 rounded-xl bg-[#0f8a5f] hover:bg-[#0a6b49] text-white font-bold text-sm cursor-pointer"
                              >
                                Request Upgrade to {p.name}
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {data?.packageRequests && data.packageRequests.length > 0 && (
                      <div className="bg-white border border-[#e6e8ee] rounded-2xl p-6">
                        <h3 className="font-bold text-base mb-3">Package Upgrade Requests</h3>
                        <div className="divide-y divide-[#e6e8ee] text-sm">
                          {data.packageRequests.map((r) => (
                            <div key={r.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                              <div>
                                <span>
                                  Requested <b className="uppercase">{r.requested_tier}</b>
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
                                  <td className="py-3 pr-3 capitalize font-semibold text-[#3b4863]">
                                    {inv.packageTier}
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

            {/* LEAD ANALYTICS (PREMIUM) */}
            {tab === "analytics" && user.role !== "buyer" && (
              <div className="bg-white border border-[#e6e8ee] rounded-3xl p-6 sm:p-8">
                {user.packageTier !== "premium" ? (
                  <div className="text-center py-8 max-w-md mx-auto">
                    <span className="w-12 h-12 rounded-2xl bg-[#fff4e0] text-[#b54708] grid place-items-center mx-auto mb-3">
                      <Lock className="w-6 h-6" />
                    </span>
                    <h2 className="font-display text-2xl font-extrabold text-[#0f1d36] mb-2">
                      Lead Analytics is a Premium feature
                    </h2>
                    <p className="text-sm text-[#6c7791] mb-5">
                      Upgrade to the Premium package to track how many buyers revealed your phone
                      number on each listing, plus get Homepage Spotlight placement.
                    </p>
                    <button
                      type="button"
                      onClick={() => setTab("packages")}
                      className="inline-flex items-center gap-2 bg-[#0b1a33] text-[#ffb627] font-bold px-5 py-3 rounded-xl text-sm cursor-pointer"
                    >
                      <Crown className="w-4 h-4" />
                      View Premium Package
                    </button>
                  </div>
                ) : (
                  <div>
                    <div className="flex items-center gap-2 mb-5">
                      <Sparkles className="w-5 h-5 text-[#0f8a5f]" />
                      <h2 className="font-display text-2xl font-extrabold text-[#0f1d36]">
                        Seller Lead Analytics
                      </h2>
                    </div>
                    <div className="grid sm:grid-cols-2 gap-4 mb-6">
                      <div className="p-5 rounded-2xl bg-[#f7f8fb] border border-[#e6e8ee]">
                        <span className="text-xs font-bold text-[#6c7791] uppercase">
                          Interested Buyers
                        </span>
                        <b className="font-display text-3xl block mt-1">
                          {data?.sellerAnalytics?.totalLeads ?? 0}
                        </b>
                      </div>
                      <div className="p-5 rounded-2xl bg-[#f7f8fb] border border-[#e6e8ee]">
                        <span className="text-xs font-bold text-[#6c7791] uppercase">
                          Total Number Reveals
                        </span>
                        <b className="font-display text-3xl block mt-1">
                          {data?.sellerAnalytics?.totalReveals ?? 0}
                        </b>
                      </div>
                    </div>
                    <h3 className="font-bold text-sm text-[#3b4863] mb-3">Breakdown by Listing</h3>
                    <div className="divide-y divide-[#e6e8ee] text-sm">
                      {data?.sellerAnalytics?.byListing.map((row) => (
                        <div key={row.id} className="py-3 flex items-center justify-between">
                          <span className="font-semibold text-[#0f1d36]">{row.title}</span>
                          <span className="text-xs font-bold text-[#0a6b49] bg-[#e8f6ef] px-3 py-1 rounded-full">
                            {row.leadsCount} buyer{row.leadsCount === 1 ? "" : "s"} ({row.revealsCount} reveals)
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </main>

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

              <div className="grid sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#3b4863] mb-1">Category *</label>
                  <select
                    value={fCategory}
                    onChange={(e) => {
                      const nextCategory = e.target.value;
                      setFCategory(nextCategory);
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
                    className="w-full border border-[#e6e8ee] rounded-xl px-3 py-2.5 text-sm bg-white outline-none focus:border-[#0f8a5f]"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#3b4863] mb-1">City *</label>
                  <select
                    value={fCity}
                    onChange={(e) => setFCity(e.target.value)}
                    className="w-full border border-[#e6e8ee] rounded-xl px-3 py-2.5 text-sm bg-white outline-none focus:border-[#0f8a5f]"
                  >
                    {CITIES.map((c) => (
                      <option key={c.name} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#3b4863] mb-1">Type</label>
                  <select
                    value={fCondition}
                    onChange={(e) => setFCondition(e.target.value as typeof fCondition)}
                    className="w-full border border-[#e6e8ee] rounded-xl px-3 py-2.5 text-sm bg-white outline-none focus:border-[#0f8a5f]"
                  >
                    <option value="new">New Product</option>
                    <option value="used">Used / Pre-owned</option>
                    <option value="service">Service / Job / Rental</option>
                  </select>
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
                    {getCategory(fCategory).name} Specifications (optional)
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
                          <select
                            value={fAttributes[def.key] ?? ""}
                            onChange={(e) =>
                              setFAttributes((prev) => ({ ...prev, [def.key]: e.target.value }))
                            }
                            className="w-full border border-[#e6e8ee] rounded-xl px-3 py-2 text-sm bg-white outline-none focus:border-[#0f8a5f]"
                          >
                            <option value="">{def.placeholder}</option>
                            {def.options.map((opt) => (
                              <option key={opt} value={opt}>
                                {opt}
                              </option>
                            ))}
                          </select>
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
                  Photos (up to 6, first image is cover)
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
                  {fImages.length < 6 && (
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
              </div>

              {/* Product Video (Optional) */}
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
                  {PACKAGES[upgradeTier].name} ({PACKAGES[upgradeTier].priceLabel}/mo)
                </h3>
                <p className="text-xs text-[#6c7791] mt-1">
                  Transfer <b>{PACKAGES[upgradeTier].priceLabel}</b> to any of the official accounts
                  below, then upload your payment receipt screenshot for Admin approval.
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

            {/* Official Payment Accounts */}
            <div>
              <label className="block text-xs font-extrabold uppercase tracking-wider text-[#0f8a5f] mb-2">
                1. Select Payment Account &amp; Transfer {PACKAGES[upgradeTier].priceLabel}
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

      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-[#0b1a33] text-white px-5 py-3 rounded-xl shadow-xl font-semibold text-sm">
          {toast}
        </div>
      )}
    </div>
  );
}
