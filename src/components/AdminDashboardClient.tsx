"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  Check,
  Download,
  Edit3,
  ExternalLink,
  Flag,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Megaphone,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Package,
  Plus,
  Receipt,
  Search,
  ShieldCheck,
  Star,
  Tags,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { FindKeroLogo } from "@/components/FindKeroLogo";
import { NotificationBell } from "@/components/NotificationBell";
import {
  AdminTaxonomyManager,
  type AdminAttribute,
  type AdminCategory,
  type AdminCity,
} from "@/components/AdminTaxonomyManager";
import type { SessionUser } from "@/lib/auth";
import {
  AD_PLACEMENTS,
  CATEGORIES,
  CITIES,
  PACKAGES,
  formatRs,
  getAddon,
  getCategory,
  timeAgo,
  type PackageTier,
} from "@/lib/constants";
import type { PublicListing } from "@/lib/listings";

interface AdminLead {
  id: string;
  listingId: string;
  listingTitle: string;
  listingCategory: string;
  listingCity: string;
  listingPrice: number | null;
  listingPackage: string;
  buyerId: string;
  buyerName: string;
  buyerEmail: string;
  buyerPhone: string;
  buyerCity: string;
  sellerId: string;
  sellerName: string;
  sellerEmail: string;
  sellerPhone: string;
  actionType: string;
  buyerNote: string | null;
  offerAmount: number | null;
  leadStatus: "new" | "contacted" | "closed";
  adminNote: string | null;
  revealCount: number;
  createdAt: string;
  lastInteractionAt: string;
}

interface AdminUserRow {
  id: string;
  name: string;
  email: string;
  phone: string;
  city: string;
  role: "buyer" | "seller" | "admin";
  packageTier: PackageTier;
  packageStatus: string;
  requestedPackage: string | null;
  businessName: string | null;
  verified: boolean;
  listingsCount: number;
  buyerRevealsCount: number;
  sellerLeadsCount: number;
  createdAt: string;
}

interface AdminPackageRequest {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  userPhone: string;
  businessName: string | null;
  currentTier: string;
  requestedTier: PackageTier;
  billingCycle: string;
  paymentMethod: string | null;
  paymentReference: string | null;
  receiptUrl: string | null;
  notes: string | null;
  status: "pending" | "approved" | "rejected";
  createdAt: string;
}

interface AdminReport {
  id: string;
  listingId: string;
  listingTitle: string;
  listingStatus: string;
  listingCity: string;
  listingCategory: string;
  reporterName: string;
  reporterEmail: string;
  reason: string;
  details: string | null;
  status: "open" | "reviewed" | "dismissed";
  createdAt: string;
  resolvedAt: string | null;
}

interface AdminAd {
  id: string;
  title: string;
  description: string | null;
  ctaText: string | null;
  linkUrl: string;
  imageUrl: string | null;
  placement: string;
  isActive: boolean;
  createdAt: string;
}

interface AdminAddonOrder {
  id: string;
  userId: string;
  listingId: string;
  listingTitle: string;
  addonId: string;
  amount: number;
  paymentMethod: string | null;
  paymentReference: string | null;
  receiptUrl: string | null;
  notes: string | null;
  status: "pending" | "approved" | "rejected";
  createdAt: string;
  userName: string;
  userEmail: string;
  businessName: string | null;
}

interface AdminInvoice {
  id: string;
  invoiceNo: string;
  userId: string;
  userName: string;
  userEmail: string;
  businessName: string | null;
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

interface AdminReview {
  id: string;
  listingId: string;
  listingTitle: string;
  listingCity: string;
  userId: string | null;
  reviewerName: string;
  reviewerEmail: string;
  rating: number;
  comment: string;
  status: "pending" | "approved" | "rejected";
  sellerReply: string | null;
  sellerRepliedAt: string | null;
  createdAt: string;
}

interface AdminOverview {
  categories: AdminCategory[];
  cities: AdminCity[];
  attributes: AdminAttribute[];
  listings: PublicListing[];
  leads: AdminLead[];
  users: AdminUserRow[];
  packageRequests: AdminPackageRequest[];
  reports: AdminReport[];
  ads: AdminAd[];
  addonOrders: AdminAddonOrder[];
  invoices: AdminInvoice[];
  reviews: AdminReview[];
}

interface PaletteItem {
  id: string;
  group: string;
  title: string;
  subtitle: string;
  icon: ReactNode;
  action: () => void;
}

export function AdminDashboardClient({ user }: { user: SessionUser }) {
  const router = useRouter();
  const [data, setData] = useState<AdminOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  useEffect(() => {
    if (!mobileSidebarOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setMobileSidebarOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileSidebarOpen]);
  const [view, setView] = useState<
    | "overview"
    | "leads"
    | "reports"
    | "listings"
    | "users"
    | "ads"
    | "revenue"
    | "reviews"
    | "taxonomy"
  >("overview");
  const [resolvingReportId, setResolvingReportId] = useState<string | null>(null);
  const [resolvingAddonId, setResolvingAddonId] = useState<string | null>(null);
  const [moderatingReviewId, setModeratingReviewId] = useState<string | null>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [paletteQuery, setPaletteQuery] = useState("");
  const [paletteIndex, setPaletteIndex] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const [receiptPreviewUrl, setReceiptPreviewUrl] = useState<string | null>(null);

  // Advertisement management modal state
  const [adModalOpen, setAdModalOpen] = useState(false);
  const [editingAdId, setEditingAdId] = useState<string | null>(null);
  const [adTitle, setAdTitle] = useState("");
  const [adDescription, setAdDescription] = useState("");
  const [adCta, setAdCta] = useState("");
  const [adLink, setAdLink] = useState("");
  const [adImage, setAdImage] = useState("");
  const [adPlacement, setAdPlacement] = useState<"home_footer" | "listing_detail">("home_footer");
  const [adActive, setAdActive] = useState(true);
  const [savingAd, setSavingAd] = useState(false);
  const [adError, setAdError] = useState<string | null>(null);

  // Filters for listings
  const [statusFilter, setStatusFilter] = useState<"pending" | "approved" | "rejected" | "">("");
  const [listSearch, setListSearch] = useState("");
  const [catFilter, setCatFilter] = useState("");
  const [cityFilter, setCityFilter] = useState("");

  // Filters for leads
  const [leadSearch, setLeadSearch] = useState("");
  const [leadStatusFilter, setLeadStatusFilter] = useState<"" | "new" | "contacted" | "closed">("");

  // Complete Listing & User Configuration Modal
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editListingId, setEditListingId] = useState<string | null>(null);
  const [editUserId, setEditUserId] = useState<string | null>(null);
  const [createForUserId, setCreateForUserId] = useState<string | null>(null);
  const [createError, setCreateError] = useState<string | null>(null);
  const [uploadingListingImages, setUploadingListingImages] = useState(false);
  const [savingConfig, setSavingConfig] = useState(false);

  // Add User / Seller modal state
  const [addUserOpen, setAddUserOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newBizName, setNewBizName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newCity, setNewCity] = useState("Karachi");
  const [newRole, setNewRole] = useState<"buyer" | "seller" | "admin">("seller");
  const [newPassword, setNewPassword] = useState("");
  const [newTier, setNewTier] = useState<PackageTier>("basic");
  const [newVerified, setNewVerified] = useState(true);
  const [newWithListing, setNewWithListing] = useState(true);
  const [creatingUser, setCreatingUser] = useState(false);
  const [addUserError, setAddUserError] = useState<string | null>(null);

  // Listing fields
  const [elTitle, setElTitle] = useState("");
  const [elCat, setElCat] = useState(CATEGORIES[0]?.id || "retail-wholesale");
  const [elSubcat, setElSubcat] = useState("");
  const [elCity, setElCity] = useState("Karachi");
  const [elArea, setElArea] = useState("");
  const [elPhone, setElPhone] = useState("");
  const [elPrice, setElPrice] = useState("");
  const [elUnit, setElUnit] = useState("");
  const [elCond, setElCond] = useState<"new" | "used" | "service">("new");
  const [elDesc, setElDesc] = useState("");
  const [elImages, setElImages] = useState<string[]>([]);
  const [elVideoUrl, setElVideoUrl] = useState("");
  const [elStatus, setElStatus] = useState<"pending" | "approved" | "rejected" | "sold">("approved");
  const [elTier, setElTier] = useState<PackageTier>("basic");
  const [elVerified, setElVerified] = useState(false);

  // User/Seller fields
  const [euName, setEuName] = useState("");
  const [euBizName, setEuBizName] = useState("");
  const [euEmail, setEuEmail] = useState("");
  const [euPhone, setEuPhone] = useState("");
  const [euCity, setEuCity] = useState("Karachi");
  const [euRole, setEuRole] = useState<"buyer" | "seller" | "admin">("seller");
  const [euTier, setEuTier] = useState<PackageTier>("basic");
  const [euVerified, setEuVerified] = useState(false);
  const [euPassword, setEuPassword] = useState("");

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast((p) => (p === msg ? null : p)), 2800);
  }

  const fetchAdminOverview = useCallback(async (): Promise<AdminOverview | null> => {
    const res = await fetch("/api/admin/overview");
    if (res.status === 401 || res.status === 403) {
      router.push("/login?next=/admin");
      return null;
    }
    if (!res.ok) return null;
    return (await res.json()) as AdminOverview;
  }, [router]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const json = await fetchAdminOverview();
      if (json) setData(json);
    } finally {
      setLoading(false);
    }
  }, [fetchAdminOverview]);

  useEffect(() => {
    let active = true;
    fetchAdminOverview()
      .then((json) => {
        if (active && json) setData(json);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchAdminOverview]);

  function toggleSidebar() {
    setSidebarCollapsed((prev) => !prev);
  }

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
        setPaletteQuery("");
        setPaletteIndex(0);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  }

  async function updateListing(
    id: string,
    patch: {
      status?: string;
      verified?: boolean;
      packageTier?: PackageTier;
      homeSpotlight?: boolean;
    }
  ) {
    const res = await fetch(`/api/admin/listings/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      showToast("Listing updated");
      await loadData();
    } else {
      let message = "Could not update listing";
      try {
        const json = await res.json();
        if (json?.error) message = json.error;
      } catch {
        // ignore parse error
      }
      showToast(message);
    }
  }

  async function deleteListing(id: string) {
    if (!confirm("Permanently delete this listing?")) return;
    const res = await fetch(`/api/admin/listings/${id}`, { method: "DELETE" });
    if (res.ok) {
      showToast("Listing deleted");
      await loadData();
    }
  }

  async function deleteSampleListings() {
    if (!confirm("Delete all sample listings from setup? Real user listings are kept.")) return;
    const res = await fetch("/api/admin/listings?sample=1", { method: "DELETE" });
    if (res.ok) {
      showToast("Sample listings deleted");
      await loadData();
    }
  }

  async function resolveReport(
    id: string,
    status: "open" | "reviewed" | "dismissed",
    removeListing = false
  ) {
    if (removeListing && !confirm("Reject this listing and remove it from the marketplace?")) {
      return;
    }
    setResolvingReportId(id);
    try {
      const res = await fetch(`/api/admin/reports/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, removeListing }),
      });
      const json = await res.json();
      if (res.ok) {
        showToast(json.message || "Report updated");
        await loadData();
      } else {
        showToast(json.error || "Could not update report");
      }
    } finally {
      setResolvingReportId(null);
    }
  }

  async function updateAddonOrder(id: string, requestAction: "approved" | "rejected") {
    setResolvingAddonId(id);
    try {
      const res = await fetch(`/api/admin/addons/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requestAction }),
      });
      const json = await res.json();
      if (res.ok) {
        showToast(json.message || "Add-on order updated");
        await loadData();
      } else {
        showToast(json.error || "Could not update add-on order");
      }
    } finally {
      setResolvingAddonId(null);
    }
  }

  async function moderateReview(id: string, status: "approved" | "rejected") {
    setModeratingReviewId(id);
    try {
      const res = await fetch(`/api/admin/reviews/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const json = await res.json();
      if (res.ok) {
        showToast(json.message || "Review updated");
        await loadData();
      } else {
        showToast(json.error || "Could not moderate review");
      }
    } finally {
      setModeratingReviewId(null);
    }
  }

  function openAdModal(ad: AdminAd | null) {
    setEditingAdId(ad ? ad.id : null);
    setAdTitle(ad?.title || "");
    setAdDescription(ad?.description || "");
    setAdCta(ad?.ctaText || "");
    setAdLink(ad?.linkUrl || "");
    setAdImage(ad?.imageUrl || "");
    setAdPlacement(ad?.placement === "listing_detail" ? "listing_detail" : "home_footer");
    setAdActive(ad ? ad.isActive : true);
    setAdError(null);
    setAdModalOpen(true);
  }

  async function saveAd(e: React.FormEvent) {
    e.preventDefault();
    setSavingAd(true);
    setAdError(null);
    try {
      const payload = {
        title: adTitle,
        description: adDescription,
        ctaText: adCta,
        linkUrl: adLink,
        imageUrl: adImage,
        placement: adPlacement,
        isActive: adActive,
      };
      const res = await fetch(editingAdId ? `/api/admin/ads/${editingAdId}` : "/api/admin/ads", {
        method: editingAdId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        setAdError(json.error || "Could not save advertisement.");
        return;
      }
      setAdModalOpen(false);
      showToast(editingAdId ? "Advertisement updated." : "Advertisement created.");
      await loadData();
    } catch {
      setAdError("Network error while saving advertisement.");
    } finally {
      setSavingAd(false);
    }
  }

  async function toggleAdActive(ad: AdminAd) {
    const res = await fetch(`/api/admin/ads/${ad.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !ad.isActive }),
    });
    if (res.ok) {
      showToast(ad.isActive ? "Advertisement paused." : "Advertisement activated.");
      await loadData();
    } else {
      showToast("Could not update advertisement.");
    }
  }

  async function deleteAd(id: string) {
    if (!confirm("Delete this advertisement?")) return;
    const res = await fetch(`/api/admin/ads/${id}`, { method: "DELETE" });
    if (res.ok) {
      showToast("Advertisement deleted.");
      await loadData();
    } else {
      showToast("Could not delete advertisement.");
    }
  }

  async function updateUser(
    id: string,
    patch: {
      packageTier?: PackageTier;
      verified?: boolean;
      role?: string;
      requestId?: string;
      requestAction?: "approved" | "rejected";
    }
  ) {
    const res = await fetch(`/api/admin/users/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      showToast("User & package updated");
      await loadData();
    } else {
      showToast("Update failed");
    }
  }

  function openConfigModal(listing: PublicListing | null, userRow: AdminUserRow | null) {
    const resolvedUser =
      userRow || (listing ? data?.users.find((u) => u.id === listing.sellerId) ?? null : null);

    setCreateForUserId(null);
    setCreateError(null);
    setEuPassword("");
    setEditListingId(listing ? listing.id : null);
    if (listing) {
      setElTitle(listing.title);
      setElCat(listing.category);
      const subOptions = (data?.categories ?? []).filter(
        (c) => c.parentId === listing.category && (c.isActive || c.id === listing.subcategory)
      );
      setElSubcat(listing.subcategory || subOptions[0]?.id || "");
      setElCity(listing.city);
      setElArea(listing.area || "");
      setElPhone(listing.phone || "");
      setElPrice(listing.price != null ? String(listing.price) : "");
      setElUnit(listing.unit || "");
      setElCond(listing.itemCondition);
      setElDesc(listing.description || "");
      setElImages(listing.images || []);
      setElVideoUrl(listing.videoUrl || "");
      setElStatus(listing.status);
      setElTier(listing.packageTier);
      setElVerified(listing.verified);
    }

    setEditUserId(resolvedUser ? resolvedUser.id : null);
    if (resolvedUser) {
      setEuName(resolvedUser.name);
      setEuBizName(resolvedUser.businessName || "");
      setEuEmail(resolvedUser.email);
      setEuPhone(resolvedUser.phone);
      setEuCity(resolvedUser.city);
      setEuRole(resolvedUser.role);
      setEuTier(resolvedUser.packageTier);
      setEuVerified(resolvedUser.verified);
    }

    setEditModalOpen(true);
  }

  function openAddUserModal() {
    setNewName("");
    setNewBizName("");
    setNewEmail("");
    setNewPhone("");
    setNewCity("Karachi");
    setNewRole("seller");
    setNewPassword("");
    setNewTier("basic");
    setNewVerified(true);
    setNewWithListing(true);
    setAddUserError(null);
    setAddUserOpen(true);
  }

  function generateStrongPassword() {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
    const arr = new Uint32Array(12);
    window.crypto.getRandomValues(arr);
    let out = "";
    for (let i = 0; i < 12; i += 1) out += chars[arr[i] % chars.length];
    setNewPassword(out);
  }

  async function createAdminUser(e: React.FormEvent) {
    e.preventDefault();
    setCreatingUser(true);
    setAddUserError(null);
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newName,
          businessName: newRole === "buyer" ? "" : newBizName,
          email: newEmail,
          phone: newPhone,
          city: newCity,
          role: newRole,
          password: newPassword,
          packageTier: newRole === "buyer" ? "basic" : newTier,
          verified: newVerified,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        setAddUserError(json?.error || "Could not create user.");
        return;
      }
      const createdUser = json?.user as AdminUserRow | undefined;
      setAddUserOpen(false);
      showToast(
        `${createdUser?.businessName || createdUser?.name || newName} created${newVerified ? " & verified" : ""}.`
      );
      await loadData();
      if (newWithListing && createdUser && createdUser.role !== "buyer") {
        openCreateListingModal(createdUser);
      }
    } catch {
      setAddUserError("Network error while creating user.");
    } finally {
      setCreatingUser(false);
    }
  }

  function openCreateListingModal(seller: AdminUserRow) {
    const majors = (data?.categories ?? []).filter((c) => !c.parentId && c.isActive);
    const firstCat = majors[0]?.id || CATEGORIES[0]?.id || "retail-wholesale";
    const firstSub =
      (data?.categories ?? []).find((c) => c.parentId === firstCat && c.isActive)?.id || "";
    setCreateForUserId(seller.id);
    setCreateError(null);
    setEditListingId(null);
    setEditUserId(null);
    setElTitle("");
    setElCat(firstCat);
    setElSubcat(firstSub);
    setElCity(seller.city || "Karachi");
    setElArea("");
    setElPhone(seller.phone || "");
    setElPrice("");
    setElUnit("");
    setElCond("new");
    setElDesc("");
    setElImages([]);
    setElVideoUrl("");
    setElStatus("approved");
    setElTier(seller.packageTier || "basic");
    setElVerified(Boolean(seller.verified));
    setEditModalOpen(true);
  }

  async function handleAdminListingImages(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (files.length === 0) return;
    const available = 10 - elImages.length;
    if (available <= 0) {
      setCreateError("Maximum 10 photos per listing.");
      return;
    }
    setUploadingListingImages(true);
    setCreateError(null);
    try {
      const uploaded: string[] = [];
      for (const file of files.slice(0, available)) {
        const fd = new FormData();
        fd.append("files", file);
        const res = await fetch("/api/uploads", { method: "POST", body: fd });
        const json = await res.json().catch(() => null);
        if (!res.ok) {
          setCreateError(json?.error || "Photo upload failed.");
          break;
        }
        if (Array.isArray(json?.urls)) uploaded.push(...(json.urls as string[]));
      }
      if (uploaded.length > 0) {
        setElImages((prev) => [...prev, ...uploaded].slice(0, 10));
      }
    } catch {
      setCreateError("Photo upload failed.");
    } finally {
      setUploadingListingImages(false);
    }
  }

  async function saveCompleteConfig(e: React.FormEvent) {
    e.preventDefault();
    setSavingConfig(true);
    try {
      if (editListingId) {
        const lRes = await fetch(`/api/admin/listings/${editListingId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: elTitle,
            category: elCat,
            subcategory: elSubcat,
            city: elCity,
            area: elArea,
            phone: elPhone,
            price: elPrice === "" ? null : Number(elPrice),
            unit: elUnit,
            itemCondition: elCond,
            description: elDesc,
            images: elImages,
            videoUrl: elVideoUrl,
            status: elStatus,
            packageTier: elTier,
            verified: elVerified,
          }),
        });
        if (!lRes.ok) {
          showToast("Failed to save listing settings");
          return;
        }
      } else if (createForUserId) {
        setCreateError(null);
        const lRes = await fetch("/api/admin/listings", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            sellerId: createForUserId,
            title: elTitle,
            category: elCat,
            subcategory: elSubcat,
            city: elCity,
            area: elArea,
            phone: elPhone,
            price: elPrice === "" ? null : Number(elPrice),
            unit: elUnit,
            itemCondition: elCond,
            description: elDesc,
            images: elImages,
            videoUrl: elVideoUrl,
            status: elStatus === "pending" ? "pending" : "approved",
            packageTier: elTier,
            verified: elVerified,
          }),
        });
        const lJson = await lRes.json().catch(() => null);
        if (!lRes.ok) {
          const msg = lJson?.error || "Failed to create listing";
          setCreateError(msg);
          showToast(msg);
          return;
        }
        setCreateForUserId(null);
        setEditModalOpen(false);
        showToast(lJson?.message || "Listing created!");
        await loadData();
        return;
      }

      if (editUserId) {
        const uRes = await fetch(`/api/admin/users/${editUserId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: euName,
            businessName: euBizName,
            email: euEmail,
            phone: euPhone,
            city: euCity,
            role: euRole,
            packageTier: euTier,
            verified: euVerified,
            ...(euPassword.trim() ? { password: euPassword } : {}),
          }),
        });
        if (!uRes.ok) {
          const uJson = await uRes.json().catch(() => null);
          showToast(uJson?.error || "Failed to save user settings");
          return;
        }
      }

      setEditModalOpen(false);
      showToast("Listing & user settings saved!");
      await loadData();
    } finally {
      setSavingConfig(false);
    }
  }

  async function updateLeadStatus(id: string, leadStatus: "new" | "contacted" | "closed") {
    const res = await fetch(`/api/admin/leads/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ leadStatus }),
    });
    if (res.ok) {
      showToast("Lead status updated");
      await loadData();
    }
  }

  function exportLeadsCsv() {
    if (!data?.leads.length) return;
    const header = [
      "Lead ID",
      "Timestamp",
      "Buyer Name",
      "Buyer Email",
      "Buyer Phone",
      "Buyer City",
      "Listing Title",
      "Listing Package",
      "Listing Price",
      "Seller Name",
      "Seller Phone",
      "Action",
      "Reveal Count",
      "Lead Status",
      "Buyer Note",
    ];
    const rows = data.leads.map((l) => [
      l.id,
      l.lastInteractionAt,
      l.buyerName,
      l.buyerEmail,
      l.buyerPhone,
      l.buyerCity,
      l.listingTitle,
      l.listingPackage,
      l.listingPrice ?? "",
      l.sellerName,
      l.sellerPhone,
      l.actionType,
      l.revealCount,
      l.leadStatus,
      (l.buyerNote || "").replace(/[\r\n]+/g, " "),
    ]);
    const csv = [header, ...rows]
      .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `findkero-leads-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const pendingListings = useMemo(
    () => (data?.listings ?? []).filter((l) => l.status === "pending"),
    [data]
  );
  const newLeadsCount = useMemo(
    () => (data?.leads ?? []).filter((l) => l.leadStatus === "new").length,
    [data]
  );
  const pendingPkgCount = useMemo(
    () => (data?.packageRequests ?? []).filter((r) => r.status === "pending").length,
    [data]
  );
  const openReportsCount = useMemo(
    () => (data?.reports ?? []).filter((r) => r.status === "open").length,
    [data]
  );
  const pendingAddonCount = useMemo(
    () => (data?.addonOrders ?? []).filter((o) => o.status === "pending").length,
    [data]
  );
  const pendingReviewsCount = useMemo(
    () => (data?.reviews ?? []).filter((r) => r.status === "pending").length,
    [data]
  );
  const revenueSummary = useMemo(() => {
    const paidInvoices = (data?.invoices ?? []).filter((i) => i.status === "paid");
    const approvedAddons = (data?.addonOrders ?? []).filter((o) => o.status === "approved");
    const packageTotal = paidInvoices.reduce((sum, i) => sum + i.amount, 0);
    const addonTotal = approvedAddons.reduce((sum, o) => sum + o.amount, 0);
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
    const thisMonth =
      paidInvoices
        .filter((i) => new Date(i.createdAt).getTime() >= monthStart)
        .reduce((sum, i) => sum + i.amount, 0) +
      approvedAddons
        .filter((o) => new Date(o.createdAt).getTime() >= monthStart)
        .reduce((sum, o) => sum + o.amount, 0);
    return { packageTotal, addonTotal, total: packageTotal + addonTotal, thisMonth };
  }, [data]);
  const sampleCount = useMemo(
    () => (data?.listings ?? []).filter((l) => l.isSample).length,
    [data]
  );

  const homeSpotlightCount = useMemo(
    () => (data?.listings ?? []).filter((l) => l.isHomeSpotlight && l.status === "approved").length,
    [data]
  );

  const filteredListings = useMemo(() => {
    const q = listSearch.trim().toLowerCase();
    return (data?.listings ?? []).filter((l) => {
      if (statusFilter && l.status !== statusFilter) return false;
      if (catFilter && l.category !== catFilter) return false;
      if (cityFilter && l.city !== cityFilter) return false;
      if (
        q &&
        !`${l.title} ${l.area ?? ""} ${l.phone ?? ""} ${l.sellerName} ${l.sellerEmail ?? ""}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [data, statusFilter, catFilter, cityFilter, listSearch]);

  const filteredLeads = useMemo(() => {
    const q = leadSearch.trim().toLowerCase();
    return (data?.leads ?? []).filter((l) => {
      if (leadStatusFilter && l.leadStatus !== leadStatusFilter) return false;
      if (
        q &&
        !`${l.buyerName} ${l.buyerEmail} ${l.buyerPhone} ${l.sellerName} ${l.sellerPhone} ${l.listingTitle}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [data, leadSearch, leadStatusFilter]);

  const categoryBreakdown = useMemo(() => {
    const listings = data?.listings ?? [];
    const counts = CATEGORIES.map((c) => ({
      name: c.shortName,
      count: listings.filter((l) => l.category === c.id).length,
    })).sort((a, b) => b.count - a.count);
    const max = Math.max(1, ...counts.map((c) => c.count));
    return { counts, max };
  }, [data]);

  // ---- CTRL+K COMMAND PALETTE (realtime search across admin data) ----
  const paletteQ = paletteQuery.trim().toLowerCase();
  const paletteMatch = (...values: Array<string | null | undefined>) =>
    !paletteQ || values.some((value) => (value || "").toLowerCase().includes(paletteQ));
  const paletteGroupsMap = new Map<string, PaletteItem[]>();
  const pushPalette = (group: string, item: PaletteItem) => {
    const arr = paletteGroupsMap.get(group) ?? [];
    arr.push(item);
    paletteGroupsMap.set(group, arr);
  };

  const quickActions: PaletteItem[] = [
    {
      id: "qa-overview",
      group: "Quick actions",
      title: "Overview",
      subtitle: "Marketplace stats and recent leads",
      icon: <LayoutDashboard className="w-4 h-4" />,
      action: () => {
        setPaletteOpen(false);
        setView("overview");
      },
    },
    {
      id: "qa-leads",
      group: "Quick actions",
      title: "Buyer-Seller Leads",
      subtitle: "All buyer reveals, inquiries and offers",
      icon: <Activity className="w-4 h-4" />,
      action: () => {
        setPaletteOpen(false);
        setView("leads");
      },
    },
    {
      id: "qa-listings",
      group: "Quick actions",
      title: "Listings",
      subtitle: "Approve, edit or reject listings",
      icon: <ListChecks className="w-4 h-4" />,
      action: () => {
        setPaletteOpen(false);
        setView("listings");
      },
    },
    {
      id: "qa-reports",
      group: "Quick actions",
      title: "Reported Listings",
      subtitle: "Review buyer-submitted reports",
      icon: <Flag className="w-4 h-4" />,
      action: () => {
        setPaletteOpen(false);
        setView("reports");
      },
    },
    {
      id: "qa-users",
      group: "Quick actions",
      title: "Users & Packages",
      subtitle: "Manage users and package requests",
      icon: <Users className="w-4 h-4" />,
      action: () => {
        setPaletteOpen(false);
        setView("users");
      },
    },
    {
      id: "qa-market",
      group: "Quick actions",
      title: "Open Live Marketplace",
      subtitle: "Go to the FindKero homepage",
      icon: <ExternalLink className="w-4 h-4" />,
      action: () => {
        setPaletteOpen(false);
        router.push("/");
      },
    },
    {
      id: "qa-ads",
      group: "Quick actions",
      title: "Advertisements",
      subtitle: "Manage homepage and listing page ad spaces",
      icon: <Megaphone className="w-4 h-4" />,
      action: () => {
        setPaletteOpen(false);
        setView("ads");
      },
    },
    {
      id: "qa-reviews",
      group: "Quick actions",
      title: "Review Moderation",
      subtitle: "Approve or reject buyer reviews",
      icon: <Star className="w-4 h-4" />,
      action: () => {
        setPaletteOpen(false);
        setView("reviews");
      },
    },
    {
      id: "qa-revenue",
      group: "Quick actions",
      title: "Revenue & Invoices",
      subtitle: "Manual package and add-on payments",
      icon: <Receipt className="w-4 h-4" />,
      action: () => {
        setPaletteOpen(false);
        setView("revenue");
      },
    },
    {
      id: "qa-taxonomy",
      group: "Quick actions",
      title: "Categories & Cities",
      subtitle: "Manage categories, cities and listing attributes",
      icon: <Tags className="w-4 h-4" />,
      action: () => {
        setPaletteOpen(false);
        setView("taxonomy");
      },
    },
  ];
  for (const action of quickActions) {
    if (paletteMatch(action.title, action.subtitle)) pushPalette("Quick actions", action);
  }

  if (paletteQ && data) {
    for (const listing of data.listings) {
      if (
        !paletteMatch(
          listing.title,
          listing.city,
          listing.area,
          listing.status,
          listing.category,
          listing.sellerName,
          listing.sellerBusinessName
        )
      ) {
        continue;
      }
      pushPalette("Listings", {
        id: `listing-${listing.id}`,
        group: "Listings",
        title: listing.title,
        subtitle: `${getCategory(listing.category).shortName} · ${listing.city} · ${listing.status} · ${formatRs(listing.price)}`,
        icon: <Package className="w-4 h-4" />,
        action: () => {
          setPaletteOpen(false);
          openConfigModal(listing, null);
        },
      });
    }
    for (const row of data.users) {
      if (!paletteMatch(row.name, row.email, row.phone, row.businessName, row.role, row.city)) {
        continue;
      }
      pushPalette("Users", {
        id: `user-${row.id}`,
        group: "Users",
        title: row.businessName || row.name,
        subtitle: `${row.role} · ${row.email} · ${row.packageTier} package`,
        icon: <Users className="w-4 h-4" />,
        action: () => {
          setPaletteOpen(false);
          openConfigModal(null, row);
        },
      });
    }
    for (const lead of data.leads) {
      if (
        !paletteMatch(
          lead.buyerName,
          lead.buyerEmail,
          lead.buyerPhone,
          lead.sellerName,
          lead.listingTitle,
          lead.actionType
        )
      ) {
        continue;
      }
      pushPalette("Buyer Leads", {
        id: `lead-${lead.id}`,
        group: "Buyer Leads",
        title: lead.listingTitle,
        subtitle: `${lead.buyerName} · ${lead.buyerPhone} · ${lead.actionType.replace("_", " ")}`,
        icon: <Activity className="w-4 h-4" />,
        action: () => {
          setPaletteOpen(false);
          setView("leads");
          setLeadSearch(lead.buyerPhone || lead.buyerName);
        },
      });
    }
    for (const req of data.packageRequests) {
      if (
        !paletteMatch(
          req.userName,
          req.userEmail,
          req.businessName,
          req.requestedTier,
          req.status,
          req.paymentMethod
        )
      ) {
        continue;
      }
      pushPalette("Package Requests", {
        id: `pkg-${req.id}`,
        group: "Package Requests",
        title: `${req.businessName || req.userName} - ${req.requestedTier.toUpperCase()}`,
        subtitle: `${req.status} · ${req.paymentMethod || "payment"} · ${req.userEmail}`,
        icon: <Package className="w-4 h-4" />,
        action: () => {
          setPaletteOpen(false);
          setView("users");
        },
      });
    }
    for (const report of data.reports) {
      if (
        !paletteMatch(
          report.listingTitle,
          report.reason,
          report.reporterName,
          report.status,
          report.details
        )
      ) {
        continue;
      }
      pushPalette("Reports", {
        id: `report-${report.id}`,
        group: "Reports",
        title: report.listingTitle,
        subtitle: `${report.reason} · ${report.status} · by ${report.reporterName}`,
        icon: <Flag className="w-4 h-4" />,
        action: () => {
          setPaletteOpen(false);
          setView("reports");
        },
      });
    }
  }

  const paletteLimits: Record<string, number> = {
    "Quick actions": 8,
    Listings: 8,
    Users: 8,
    "Buyer Leads": 6,
    "Package Requests": 5,
    Reports: 5,
  };
  const paletteOrder = [
    "Quick actions",
    "Listings",
    "Users",
    "Buyer Leads",
    "Package Requests",
    "Reports",
  ];
  const paletteGroups = paletteOrder
    .map((name) => ({
      name,
      items: (paletteGroupsMap.get(name) ?? []).slice(0, paletteLimits[name] ?? 5),
    }))
    .filter((group) => group.items.length > 0);
  const paletteFlat = paletteGroups.flatMap((group) => group.items);

  function openPalette() {
    setPaletteQuery("");
    setPaletteIndex(0);
    setPaletteOpen(true);
  }

  function handlePaletteKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Escape") {
      setPaletteOpen(false);
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setPaletteIndex((prev) => Math.min(prev + 1, Math.max(0, paletteFlat.length - 1)));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setPaletteIndex((prev) => Math.max(0, prev - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const item = paletteFlat[paletteIndex];
      if (item) item.action();
    }
  }

  return (
    <div
      className={`min-h-screen grid bg-[#f4f6fa] transition-all duration-200 ${
        sidebarCollapsed ? "lg:grid-cols-[76px_1fr]" : "lg:grid-cols-[260px_1fr]"
      }`}
    >
      {/* MOBILE SIDEBAR BACKDROP */}
      {mobileSidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-[#0b1a33]/60 backdrop-blur-xs lg:hidden"
          onClick={() => setMobileSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* SIDEBAR */}
      <aside
        onClick={(e) => {
          if ((e.target as HTMLElement).closest(".admin-nav-item")) {
            setMobileSidebarOpen(false);
          }
        }}
        className={`relative bg-[#0b1a33] text-white flex flex-col gap-2 lg:sticky lg:top-0 lg:h-screen transition-all duration-200 max-lg:fixed max-lg:inset-y-0 max-lg:left-0 max-lg:z-50 max-lg:w-[280px] max-lg:max-w-[85vw] max-lg:overflow-y-auto max-lg:transition-transform ${
          mobileSidebarOpen ? "max-lg:translate-x-0 max-lg:shadow-2xl" : "max-lg:-translate-x-full"
        } ${
          sidebarCollapsed
            ? "p-3 lg:[&_.admin-label]:hidden lg:[&_.admin-badge]:hidden lg:[&_.admin-user]:hidden lg:[&_.admin-nav-item]:justify-center lg:[&_.admin-nav-item]:px-2"
            : "p-5"
        }`}
      >
        <div className={`flex items-center mb-5 ${sidebarCollapsed ? "lg:justify-center px-0" : "px-2"}`}>
          <span className={sidebarCollapsed ? "lg:hidden" : ""}>
            <FindKeroLogo variant="dark" badge="ADMIN" />
          </span>
          {sidebarCollapsed && (
            <span className="hidden lg:grid w-10 h-10 rounded-xl bg-[#3fd69a]/15 text-[#3fd69a] place-items-center">
              <ShieldCheck className="w-5 h-5" />
            </span>
          )}
          <button
            type="button"
            onClick={() => setMobileSidebarOpen(false)}
            aria-label="Close admin menu"
            className="ml-auto lg:hidden p-2 rounded-xl text-white/70 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <button
          type="button"
          onClick={toggleSidebar}
          title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          className="hidden lg:grid absolute -right-3 top-[92px] z-20 w-8 h-8 rounded-full bg-white text-[#0b1a33] border border-[#e6e8ee] shadow-md place-items-center hover:border-[#0f8a5f] cursor-pointer transition"
        >
          {sidebarCollapsed ? (
            <PanelLeftOpen className="w-4 h-4" />
          ) : (
            <PanelLeftClose className="w-4 h-4" />
          )}
        </button>

        <button
          type="button"
          onClick={() => setView("overview")}
          className={`admin-nav-item flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition cursor-pointer ${
            view === "overview"
              ? "bg-[#3fd69a]/15 text-[#3fd69a]"
              : "text-white/75 hover:bg-white/8 hover:text-white"
          }`}
        >
          <LayoutDashboard className="w-4 h-4 shrink-0" />
          <span className="admin-label whitespace-nowrap">Overview</span>
        </button>

        <button
          type="button"
          onClick={() => setView("leads")}
          className={`admin-nav-item flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition cursor-pointer ${
            view === "leads"
              ? "bg-[#3fd69a]/15 text-[#3fd69a]"
              : "text-white/75 hover:bg-white/8 hover:text-white"
          }`}
        >
          <Activity className="w-4 h-4 shrink-0" />
          <span className="admin-label whitespace-nowrap">Buyer–Seller Leads</span>
          {newLeadsCount > 0 && (
            <span className="admin-badge ml-auto bg-[#ffb627] text-[#0b1a33] text-[11px] font-extrabold px-2 py-0.5 rounded-full">
              {newLeadsCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setView("listings")}
          className={`admin-nav-item flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition cursor-pointer ${
            view === "listings"
              ? "bg-[#3fd69a]/15 text-[#3fd69a]"
              : "text-white/75 hover:bg-white/8 hover:text-white"
          }`}
        >
          <ListChecks className="w-4 h-4 shrink-0" />
          <span className="admin-label whitespace-nowrap">Listings</span>
          {pendingListings.length > 0 && (
            <span className="admin-badge ml-auto bg-[#ffb627] text-[#0b1a33] text-[11px] font-extrabold px-2 py-0.5 rounded-full">
              {pendingListings.length}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setView("reports")}
          className={`admin-nav-item flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition cursor-pointer ${
            view === "reports"
              ? "bg-[#3fd69a]/15 text-[#3fd69a]"
              : "text-white/75 hover:bg-white/8 hover:text-white"
          }`}
        >
          <Flag className="w-4 h-4 shrink-0" />
          <span className="admin-label whitespace-nowrap">Reported Listings</span>
          {openReportsCount > 0 && (
            <span className="admin-badge ml-auto bg-[#ffb627] text-[#0b1a33] text-[11px] font-extrabold px-2 py-0.5 rounded-full">
              {openReportsCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setView("ads")}
          className={`admin-nav-item flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition cursor-pointer ${
            view === "ads"
              ? "bg-[#3fd69a]/15 text-[#3fd69a]"
              : "text-white/75 hover:bg-white/8 hover:text-white"
          }`}
        >
          <Megaphone className="w-4 h-4 shrink-0" />
          <span className="admin-label whitespace-nowrap">Advertisements</span>
          {(data?.ads ?? []).filter((ad) => ad.isActive).length > 0 && (
            <span className="admin-badge ml-auto text-[10px] font-bold text-white/45">
              {(data?.ads ?? []).filter((ad) => ad.isActive).length} live
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setView("reviews")}
          className={`admin-nav-item flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition cursor-pointer ${
            view === "reviews"
              ? "bg-[#3fd69a]/15 text-[#3fd69a]"
              : "text-white/75 hover:bg-white/8 hover:text-white"
          }`}
        >
          <Star className="w-4 h-4 shrink-0" />
          <span className="admin-label whitespace-nowrap">Reviews</span>
          {pendingReviewsCount > 0 && (
            <span className="admin-badge ml-auto bg-[#ffb627] text-[#0b1a33] text-[11px] font-extrabold px-2 py-0.5 rounded-full">
              {pendingReviewsCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setView("revenue")}
          className={`admin-nav-item flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition cursor-pointer ${
            view === "revenue"
              ? "bg-[#3fd69a]/15 text-[#3fd69a]"
              : "text-white/75 hover:bg-white/8 hover:text-white"
          }`}
        >
          <Receipt className="w-4 h-4 shrink-0" />
          <span className="admin-label whitespace-nowrap">Revenue &amp; Invoices</span>
        </button>

        <button
          type="button"
          onClick={() => setView("users")}
          className={`admin-nav-item flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition cursor-pointer ${
            view === "users"
              ? "bg-[#3fd69a]/15 text-[#3fd69a]"
              : "text-white/75 hover:bg-white/8 hover:text-white"
          }`}
        >
          <Users className="w-4 h-4 shrink-0" />
          <span className="admin-label whitespace-nowrap">Users &amp; Packages</span>
          {(pendingPkgCount + pendingAddonCount) > 0 && (
            <span className="admin-badge ml-auto bg-[#ffb627] text-[#0b1a33] text-[11px] font-extrabold px-2 py-0.5 rounded-full">
              {pendingPkgCount + pendingAddonCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setView("taxonomy")}
          className={`admin-nav-item flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition cursor-pointer ${
            view === "taxonomy"
              ? "bg-[#3fd69a]/15 text-[#3fd69a]"
              : "text-white/75 hover:bg-white/8 hover:text-white"
          }`}
        >
          <Tags className="w-4 h-4 shrink-0" />
          <span className="admin-label whitespace-nowrap">Categories &amp; Cities</span>
          <span className="admin-badge ml-auto shrink-0 whitespace-nowrap text-[10px] font-bold text-white/45">
            {data?.categories.filter((c) => !c.parentId).length ?? 0}/{(data?.cities.length ?? 0)}
          </span>
        </button>

        <Link
          href="/"
          className="admin-nav-item flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold text-white/75 hover:bg-white/8 hover:text-white transition"
        >
          <ExternalLink className="w-4 h-4 shrink-0" />
          <span className="admin-label whitespace-nowrap">View Live Marketplace</span>
        </Link>

        <div className="mt-auto pt-4 border-t border-white/10 text-xs text-white/60 space-y-2">
          <div className="px-2 admin-user">
            <b className="text-white block truncate">{user.email}</b>
            <span>Administrator</span>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            title="Sign out"
            className="admin-nav-item w-full flex items-center justify-center gap-2 py-2.5 rounded-xl border border-white/20 text-white/90 hover:bg-white/10 font-semibold cursor-pointer"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span className="admin-label whitespace-nowrap">Sign out</span>
          </button>
        </div>
      </aside>

      {/* TOP BAR + MAIN CONTENT */}
      <div className="min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 bg-white/92 backdrop-blur-md border-b border-[#e6e8ee] px-4 sm:px-8 h-16 flex items-center gap-2.5 sm:gap-3">
          <div className="min-w-0 flex-1 flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(true)}
              aria-label="Open admin menu"
              aria-expanded={mobileSidebarOpen}
              className="lg:hidden p-2 -ml-1 rounded-xl border border-[#e6e8ee] bg-white hover:border-[#0f8a5f] text-[#0f1d36] shrink-0 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <span className="block text-[10px] font-extrabold uppercase tracking-widest text-[#0f8a5f] leading-none">
                Admin Portal
              </span>
              <b className="block text-sm font-extrabold text-[#0f1d36] truncate mt-0.5">
                {view === "overview"
                  ? "Overview"
                  : view === "leads"
                    ? "Buyer-Seller Leads"
                    : view === "listings"
                      ? "Listings"
                      : view === "reports"
                        ? "Reported Listings"
                        : view === "ads"
                          ? "Advertisements"
                          : view === "reviews"
                            ? "Review Moderation"
                            : view === "revenue"
                              ? "Revenue & Invoices"
                              : view === "taxonomy"
                                ? "Categories, Cities & Attributes"
                                : "Users & Packages"}
              </b>
            </div>
          </div>

          <button
            type="button"
            onClick={openPalette}
            className="inline-flex items-center gap-2 border border-[#e6e8ee] hover:border-[#0f8a5f] bg-[#f7f8fb] rounded-xl px-3 py-2 text-sm text-[#6c7791] transition cursor-pointer min-w-0"
          >
            <Search className="w-4 h-4 shrink-0 text-[#0f8a5f]" />
            <span className="hidden md:inline truncate">Search listings, users, leads...</span>
            <span className="md:hidden">Search</span>
            <kbd className="ml-1 hidden sm:inline-flex items-center px-1.5 py-0.5 rounded-md bg-white border border-[#e6e8ee] text-[10px] font-extrabold text-[#3b4863]">
              Ctrl K
            </kbd>
          </button>

          <Link
            href="/account?new=1"
            className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm font-bold bg-[#ffb627] text-[#0b1a33] hover:brightness-95 transition whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Post Listing
          </Link>

          <NotificationBell user={user} variant="light" />

          <div className="hidden xl:flex items-center gap-2 pl-3 ml-1 border-l border-[#e6e8ee]">
            <span className="w-8 h-8 rounded-xl bg-[#0b1a33] text-[#3fd69a] grid place-items-center shrink-0">
              <ShieldCheck className="w-4 h-4" />
            </span>
            <div className="leading-tight">
              <b className="block text-xs text-[#0f1d36] max-w-[140px] truncate">{user.name}</b>
              <span className="text-[10px] text-[#6c7791]">Administrator</span>
            </div>
          </div>
        </header>

        <main className="p-5 sm:p-8 min-w-0 flex-1">
        {loading || !data ? (
          <div className="bg-white border border-[#e6e8ee] rounded-2xl p-12 text-center text-[#6c7791]">
            Loading FindKero Admin Control Center…
          </div>
        ) : (
          <>
            {/* OVERVIEW */}
            {view === "overview" && (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0f1d36]">
                      Admin Overview
                    </h1>
                    <p className="text-sm text-[#6c7791]">
                      Real-time marketplace listings, buyer contact reveals, and seller packages.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setView("leads")}
                    className="inline-flex items-center gap-2 bg-[#0f8a5f] hover:bg-[#0a6b49] text-white font-bold px-4 py-2.5 rounded-xl text-sm cursor-pointer"
                  >
                    <Activity className="w-4 h-4" />
                    Inspect All Buyer Leads ({data.leads.length})
                  </button>
                </div>

                {/* KPI CARDS */}
                <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                  <div className="bg-white border border-[#e6e8ee] rounded-2xl p-4">
                    <span className="text-xs font-bold text-[#6c7791]">Buyer Contact Reveals</span>
                    <b className="font-display text-3xl text-[#0f8a5f] block mt-1">
                      {data.leads.length}
                    </b>
                  </div>
                  <div className="bg-white border border-[#e6e8ee] rounded-2xl p-4">
                    <span className="text-xs font-bold text-[#6c7791]">Pending Review</span>
                    <b className="font-display text-3xl text-[#b54708] block mt-1">
                      {pendingListings.length}
                    </b>
                  </div>
                  <div className="bg-white border border-[#e6e8ee] rounded-2xl p-4">
                    <span className="text-xs font-bold text-[#6c7791]">Live Listings</span>
                    <b className="font-display text-3xl text-[#0f1d36] block mt-1">
                      {data.listings.filter((l) => l.status === "approved").length}
                    </b>
                  </div>
                  <div className="bg-white border border-[#e6e8ee] rounded-2xl p-4">
                    <span className="text-xs font-bold text-[#6c7791]">Featured / Premium</span>
                    <b className="font-display text-3xl text-[#0f1d36] block mt-1">
                      {data.listings.filter((l) => l.packageTier !== "basic").length}
                    </b>
                  </div>
                  <div className="bg-white border border-[#e6e8ee] rounded-2xl p-4">
                    <span className="text-xs font-bold text-[#6c7791]">Registered Users</span>
                    <b className="font-display text-3xl text-[#0f1d36] block mt-1">
                      {data.users.length}
                    </b>
                  </div>
                </div>

                {/* RECENT BUYER-SELLER INTEREST */}
                <div className="bg-white border border-[#e6e8ee] rounded-2xl p-6">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <h2 className="font-bold text-base text-[#0f1d36]">
                        Latest Buyer–Seller Contact Reveals
                      </h2>
                      <p className="text-xs text-[#6c7791]">
                        Shows which buyer revealed a seller&apos;s phone number and which product they want.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setView("leads")}
                      className="text-xs font-bold text-[#0f8a5f] hover:underline cursor-pointer"
                    >
                      Open Full Lead Tracker →
                    </button>
                  </div>

                  {!data.leads.length ? (
                    <p className="text-sm text-[#6c7791]">No buyer contact reveals recorded yet.</p>
                  ) : (
                    <div className="divide-y divide-[#e6e8ee] text-sm">
                      {data.leads.slice(0, 6).map((lead) => (
                        <div
                          key={lead.id}
                          className="py-3 flex flex-wrap items-center justify-between gap-3"
                        >
                          <div>
                            <span className="font-bold text-[#0f1d36]">{lead.buyerName}</span>{" "}
                            <span className="text-xs text-[#6c7791]">({lead.buyerPhone})</span>
                            <span className="mx-2 text-[#6c7791]">→ interested in</span>
                            <span className="font-semibold text-[#0f8a5f]">
                              {lead.listingTitle}
                            </span>{" "}
                            <span className="text-xs text-[#6c7791]">
                              by {lead.sellerName} ({lead.sellerPhone})
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-[#6c7791]">
                              {timeAgo(lead.lastInteractionAt)}
                            </span>
                            <span
                              className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full uppercase ${
                                lead.leadStatus === "new"
                                  ? "bg-[#fff4e0] text-[#b54708]"
                                  : lead.leadStatus === "contacted"
                                    ? "bg-[#e8f6ef] text-[#0a6b49]"
                                    : "bg-[#f4f6fa] text-[#6c7791]"
                              }`}
                            >
                              {lead.leadStatus}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* CATEGORY BARS + PENDING QUEUE */}
                <div className="grid lg:grid-cols-2 gap-6">
                  <div className="bg-white border border-[#e6e8ee] rounded-2xl p-6">
                    <h3 className="font-bold text-base mb-4">Listings by Category</h3>
                    <div className="space-y-2.5 text-xs">
                      {categoryBreakdown.counts.map((c) => (
                        <div
                          key={c.name}
                          className="grid grid-cols-[110px_1fr_32px] items-center gap-3"
                        >
                          <span className="font-semibold text-[#3b4863] truncate">{c.name}</span>
                          <div className="h-2.5 rounded-full bg-[#eef0f4] overflow-hidden">
                            <div
                              className="h-full rounded-full bg-[#0f8a5f]"
                              style={{ width: `${(c.count / categoryBreakdown.max) * 100}%` }}
                            />
                          </div>
                          <span className="text-right font-bold text-[#6c7791]">{c.count}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="bg-white border border-[#e6e8ee] rounded-2xl p-6">
                    <h3 className="font-bold text-base mb-4">Waiting for Review</h3>
                    {!pendingListings.length ? (
                      <p className="text-sm text-[#6c7791]">All caught up! No pending listings.</p>
                    ) : (
                      <div className="divide-y divide-[#e6e8ee]">
                        {pendingListings.slice(0, 6).map((l) => (
                          <div key={l.id} className="py-3 flex items-center justify-between gap-3">
                            <div className="min-w-0">
                              <b className="block text-sm text-[#0f1d36] truncate">{l.title}</b>
                              <small className="text-xs text-[#6c7791]">
                                {l.sellerName} · {l.city} · {timeAgo(l.createdAt)}
                              </small>
                            </div>
                            <div className="flex gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => updateListing(l.id, { status: "approved" })}
                                title="Approve"
                                className="w-8 h-8 rounded-lg border border-[#e6e8ee] text-[#0f8a5f] hover:bg-[#e8f6ef] grid place-items-center cursor-pointer"
                              >
                                <Check className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => updateListing(l.id, { status: "rejected" })}
                                title="Reject"
                                className="w-8 h-8 rounded-lg border border-[#e6e8ee] text-[#d92d20] hover:bg-[#fdecea] grid place-items-center cursor-pointer"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {sampleCount > 0 && (
                  <div className="bg-white border border-[#e6e8ee] rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <h3 className="font-bold text-base text-[#0f1d36]">Sample Seeded Listings</h3>
                      <p className="text-xs text-[#6c7791]">
                        There are currently <b>{sampleCount}</b> demo listings from initial setup.
                        You can remove them cleanly anytime before launch.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={deleteSampleListings}
                      className="inline-flex items-center gap-1.5 border border-[#f9c6c2] text-[#d92d20] hover:bg-[#fdecea] px-4 py-2 rounded-xl text-xs font-bold cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete Sample Listings
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* BUYER-SELLER LEADS TRACKER */}
            {view === "leads" && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0f1d36]">
                      Buyer–Seller Lead Tracker
                    </h1>
                    <p className="text-sm text-[#6c7791]">
                      Every time a buyer reveals or contacts a seller, the full match is logged here.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={exportLeadsCsv}
                    className="inline-flex items-center gap-2 bg-[#0b1a33] text-white font-bold px-4 py-2.5 rounded-xl text-sm cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    Export CSV
                  </button>
                </div>

                <div className="flex flex-wrap gap-3 items-center">
                  <div className="relative flex-1 min-w-[240px] max-w-md">
                    <Search className="w-4 h-4 text-[#6c7791] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      value={leadSearch}
                      onChange={(e) => setLeadSearch(e.target.value)}
                      placeholder="Search buyer, seller, phone, or listing…"
                      className="w-full bg-white border border-[#e6e8ee] rounded-xl pl-10 pr-4 py-2.5 text-sm outline-none focus:border-[#0f8a5f]"
                    />
                  </div>
                  <select
                    value={leadStatusFilter}
                    onChange={(e) => setLeadStatusFilter(e.target.value as typeof leadStatusFilter)}
                    className="bg-white border border-[#e6e8ee] rounded-xl px-3.5 py-2.5 text-sm font-semibold"
                  >
                    <option value="">All Statuses</option>
                    <option value="new">New</option>
                    <option value="contacted">Contacted</option>
                    <option value="closed">Closed</option>
                  </select>
                </div>

                <div className="bg-white border border-[#e6e8ee] rounded-2xl overflow-x-auto">
                  <table className="w-full min-w-[760px] text-left border-collapse">
                    <thead>
                      <tr className="bg-[#fafbfc] border-b border-[#e6e8ee] text-[11px] uppercase tracking-wider text-[#6c7791]">
                        <th className="py-3.5 px-4">Buyer Details</th>
                        <th className="py-3.5 px-4">Interested Listing</th>
                        <th className="py-3.5 px-4">Seller Details</th>
                        <th className="py-3.5 px-4">Contact Activity</th>
                        <th className="py-3.5 px-4">Lead Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#e6e8ee] text-sm">
                      {!filteredLeads.length ? (
                        <tr>
                          <td colSpan={5} className="py-10 text-center text-[#6c7791]">
                            No matching buyer–seller leads yet.
                          </td>
                        </tr>
                      ) : (
                        filteredLeads.map((lead) => (
                          <tr key={lead.id} className="hover:bg-[#fafbfc]">
                            <td className="py-3.5 px-4 align-top">
                              <b className="block text-[#0f1d36]">{lead.buyerName}</b>
                              <span className="text-xs text-[#0f8a5f] font-semibold block">
                                {lead.buyerPhone}
                              </span>
                              <span className="text-xs text-[#6c7791] block">
                                {lead.buyerEmail} · {lead.buyerCity}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 align-top">
                              <Link
                                href={`/listings/${lead.listingId}`}
                                className="font-bold text-[#0f1d36] hover:text-[#0f8a5f] block"
                              >
                                {lead.listingTitle}
                              </Link>
                              <span className="text-xs text-[#6c7791] block">
                                {getCategory(lead.listingCategory).shortName} · {lead.listingCity} ·{" "}
                                {formatRs(lead.listingPrice)}
                              </span>
                              <span className="inline-block mt-1 text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-[#f4f6fa] text-[#3b4863]">
                                {lead.listingPackage} tier
                              </span>
                            </td>
                            <td className="py-3.5 px-4 align-top">
                              <b className="block text-[#0f1d36]">{lead.sellerName}</b>
                              <span className="text-xs font-semibold text-[#3b4863] block">
                                {lead.sellerPhone}
                              </span>
                              <span className="text-xs text-[#6c7791] block">{lead.sellerEmail}</span>
                            </td>
                            <td className="py-3.5 px-4 align-top">
                              <span className="inline-block text-xs font-bold px-2.5 py-0.5 rounded-full bg-[#e8f6ef] text-[#0a6b49] capitalize">
                                {lead.actionType.replace("_", " ")} ({lead.revealCount}x)
                              </span>
                              {lead.offerAmount != null && (
                                <span className="block text-xs font-extrabold text-[#b54708] mt-1">
                                  Offer: {formatRs(lead.offerAmount)}
                                </span>
                              )}
                              <span className="text-xs text-[#6c7791] block mt-1">
                                {timeAgo(lead.lastInteractionAt)}
                              </span>
                              {lead.buyerNote && (
                                <p className="text-xs text-[#3b4863] bg-[#f7f8fb] rounded-lg p-2 mt-1.5 max-w-xs">
                                  &ldquo;{lead.buyerNote}&rdquo;
                                </p>
                              )}
                            </td>
                            <td className="py-3.5 px-4 align-top">
                              <select
                                value={lead.leadStatus}
                                onChange={(e) =>
                                  updateLeadStatus(
                                    lead.id,
                                    e.target.value as "new" | "contacted" | "closed"
                                  )
                                }
                                className="border border-[#e6e8ee] rounded-lg px-2.5 py-1.5 text-xs font-bold bg-white outline-none"
                              >
                                <option value="new">New</option>
                                <option value="contacted">Contacted</option>
                                <option value="closed">Closed</option>
                              </select>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* REPORTED LISTINGS */}
            {view === "reports" && (
              <div className="space-y-5">
                <div>
                  <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0f1d36]">
                    Reported Listings
                  </h1>
                  <p className="text-sm text-[#6c7791]">
                    Buyer-submitted reports for scam, misleading info or policy violations. Review
                    and take action.
                  </p>
                </div>

                {!data.reports.length ? (
                  <div className="bg-white border border-dashed border-[#c5cad6] rounded-2xl p-12 text-center text-sm text-[#6c7791]">
                    No listings have been reported yet.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {data.reports.map((report) => {
                      const statusClass =
                        report.status === "open"
                          ? "bg-[#fff4e0] text-[#b54708]"
                          : report.status === "reviewed"
                            ? "bg-[#e8f6ef] text-[#0a6b49]"
                            : "bg-[#f4f6fa] text-[#6c7791]";
                      return (
                        <div
                          key={report.id}
                          className="bg-white border border-[#e6e8ee] rounded-2xl p-5"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span
                                  className={`text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full ${statusClass}`}
                                >
                                  {report.status}
                                </span>
                                <span className="text-xs font-bold text-[#b54708]">
                                  {report.reason}
                                </span>
                                <span className="text-xs text-[#6c7791]">
                                  {timeAgo(report.createdAt)}
                                </span>
                              </div>
                              <Link
                                href={`/listings/${report.listingId}`}
                                target="_blank"
                                className="block font-bold text-[#0f1d36] hover:text-[#0f8a5f] mt-1.5"
                              >
                                {report.listingTitle}
                              </Link>
                              <p className="text-xs text-[#6c7791] mt-0.5">
                                {getCategory(report.listingCategory).shortName} ·{" "}
                                {report.listingCity} · Listing status:{" "}
                                <b className="capitalize text-[#3b4863]">{report.listingStatus}</b>
                              </p>
                              <p className="text-xs text-[#6c7791] mt-1">
                                Reported by <b className="text-[#3b4863]">{report.reporterName}</b>
                                {report.reporterEmail ? ` (${report.reporterEmail})` : ""}
                              </p>
                              {report.details && (
                                <p className="text-xs text-[#3b4863] bg-[#f7f8fb] border border-[#e6e8ee] rounded-xl px-3 py-2 mt-2 max-w-xl">
                                  &ldquo;{report.details}&rdquo;
                                </p>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                              {report.status !== "dismissed" && (
                                <button
                                  type="button"
                                  disabled={resolvingReportId === report.id}
                                  onClick={() => resolveReport(report.id, "dismissed")}
                                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#e6e8ee] hover:border-[#c5cad6] text-xs font-bold text-[#3b4863] disabled:opacity-50 cursor-pointer"
                                >
                                  <X className="w-3.5 h-3.5" />
                                  Dismiss
                                </button>
                              )}
                              {report.status === "open" && (
                                <button
                                  type="button"
                                  disabled={resolvingReportId === report.id}
                                  onClick={() => resolveReport(report.id, "reviewed")}
                                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#e6e8ee] hover:border-[#c5cad6] text-xs font-bold text-[#3b4863] disabled:opacity-50 cursor-pointer"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                  Mark Reviewed
                                </button>
                              )}
                              {report.listingStatus !== "rejected" && (
                                <button
                                  type="button"
                                  disabled={resolvingReportId === report.id}
                                  onClick={() => resolveReport(report.id, "reviewed", true)}
                                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#d92d20] hover:bg-[#b42318] text-xs font-bold text-white disabled:opacity-50 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  Reject Listing
                                </button>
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

            {/* LISTINGS MANAGEMENT */}
            {view === "listings" && (
              <div className="space-y-5">
                <div>
                  <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0f1d36]">
                    Manage Listings
                  </h1>
                  <p className="text-sm text-[#6c7791]">
                    Approve, verify, assign Basic / Featured / Premium tier, choose Homepage Spotlight
                    picks, or remove listings.
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#ffb627]/40 bg-[#fff9ec] px-4 py-3">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#7a4a00]">
                    <Star className="w-4 h-4 fill-[#ffb627] text-[#ffb627] shrink-0" />
                    <span>
                      Homepage Premium Spotlight:{" "}
                      <b>
                        {homeSpotlightCount} / 8
                      </b>{" "}
                      selected. Click the star on a listing to add or remove it from the homepage
                      carousel.
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="flex bg-white border border-[#e6e8ee] rounded-xl p-1">
                    {(
                      [
                        ["", "All"],
                        ["pending", "Pending"],
                        ["approved", "Approved"],
                        ["rejected", "Rejected"],
                      ] as const
                    ).map(([val, label]) => (
                      <button
                        key={label}
                        type="button"
                        onClick={() => setStatusFilter(val)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                          statusFilter === val
                            ? "bg-[#0b1a33] text-white"
                            : "text-[#3b4863] hover:bg-[#f7f8fb]"
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  <input
                    value={listSearch}
                    onChange={(e) => setListSearch(e.target.value)}
                    placeholder="Search title, seller, phone…"
                    className="bg-white border border-[#e6e8ee] rounded-xl px-3.5 py-2 text-sm outline-none min-w-[200px]"
                  />

                  <select
                    value={catFilter}
                    onChange={(e) => setCatFilter(e.target.value)}
                    className="bg-white border border-[#e6e8ee] rounded-xl px-3 py-2 text-sm"
                  >
                    <option value="">All Categories</option>
                    {CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.shortName}
                      </option>
                    ))}
                  </select>

                  <select
                    value={cityFilter}
                    onChange={(e) => setCityFilter(e.target.value)}
                    className="bg-white border border-[#e6e8ee] rounded-xl px-3 py-2 text-sm"
                  >
                    <option value="">All Cities</option>
                    {CITIES.map((c) => (
                      <option key={c.name} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="bg-white border border-[#e6e8ee] rounded-2xl overflow-x-auto">
                  <table className="w-full min-w-[780px] text-left border-collapse">
                    <thead>
                      <tr className="bg-[#fafbfc] border-b border-[#e6e8ee] text-[11px] uppercase tracking-wider text-[#6c7791]">
                        <th className="py-3.5 px-3">Listing</th>
                        <th className="py-3.5 px-3">Seller Email</th>
                        <th className="py-3.5 px-3">Category</th>
                        <th className="py-3.5 px-3">Price</th>
                        <th className="py-3.5 px-3">Status</th>
                        <th className="py-3.5 px-3">Package</th>
                        <th className="py-3.5 px-3">Verified</th>
                        <th className="py-3.5 px-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#e6e8ee] text-sm">
                      {!filteredListings.length ? (
                        <tr>
                          <td colSpan={8} className="py-10 text-center text-[#6c7791]">
                            No listings match this filter.
                          </td>
                        </tr>
                      ) : (
                        filteredListings.map((l) => (
                          <tr key={l.id} className="hover:bg-[#fafbfc]">
                            <td className="py-3.5 px-4">
                              <div className="flex items-center gap-3">
                                {l.images && l.images.length > 0 ? (
                                  // eslint-disable-next-line @next/next/no-img-element
                                  <img
                                    src={l.images[0]}
                                    alt={l.title}
                                    className="w-12 h-12 rounded-lg object-cover border border-[#e6e8ee] bg-[#f7f8fb] shrink-0 cursor-pointer"
                                    onClick={() => openConfigModal(l, null)}
                                  />
                                ) : (
                                  <span className="w-12 h-12 rounded-lg border border-[#e6e8ee] bg-[#f7f8fb] text-[#9aa3b5] grid place-items-center shrink-0">
                                    <Package className="w-5 h-5" />
                                  </span>
                                )}
                                <div className="min-w-0">
                                  <b className="block text-[#0f1d36]">{l.title}</b>
                                  <small className="block text-xs text-[#6c7791]">
                                    {l.sellerBusinessName || l.sellerName} · {l.city} · {l.phone}
                                  </small>
                                  {l.isHomeSpotlight && (
                                    <span className="inline-flex items-center gap-1 mt-1 text-[10px] font-extrabold uppercase tracking-wider text-[#b54708] bg-[#fff4e0] px-2 py-0.5 rounded-full">
                                      <Star className="w-3 h-3 fill-[#ffb627] text-[#ffb627]" />
                                      Homepage Spotlight
                                    </span>
                                  )}
                                </div>
                              </div>
                            </td>
                            <td className="py-3.5 px-4 text-xs text-[#3b4863] font-medium">
                              {l.sellerEmail || "-"}
                            </td>
                            <td className="py-3.5 px-4 text-xs font-semibold">
                              <span className="block">{getCategory(l.category).shortName}</span>
                              {l.subcategoryName && (
                                <span className="block text-[11px] font-medium text-[#6c7791]">
                                  {l.subcategoryName}
                                </span>
                              )}
                            </td>
                            <td className="py-3.5 px-4 font-bold text-xs">{formatRs(l.price)}</td>
                            <td className="py-3.5 px-4">
                              <span
                                className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full uppercase ${
                                  l.status === "approved"
                                    ? "bg-[#e8f6ef] text-[#0a6b49]"
                                    : l.status === "pending"
                                      ? "bg-[#fff4e0] text-[#b54708]"
                                      : l.status === "sold"
                                        ? "bg-[#eef0f4] text-[#3b4863]"
                                        : "bg-[#fdecea] text-[#d92d20]"
                                }`}
                              >
                                {l.status}
                              </span>
                            </td>
                            <td className="py-3.5 px-4">
                              <select
                                value={l.packageTier}
                                onChange={(e) =>
                                  updateListing(l.id, { packageTier: e.target.value as PackageTier })
                                }
                                className="border border-[#e6e8ee] rounded-lg px-2 py-1 text-xs font-bold bg-white"
                              >
                                <option value="basic">Basic</option>
                                <option value="featured">Featured</option>
                                <option value="premium">Premium</option>
                              </select>
                            </td>
                            <td className="py-3.5 px-4">
                              <button
                                type="button"
                                onClick={() => updateListing(l.id, { verified: !l.verified })}
                                className={`px-2.5 py-1 rounded-full text-xs font-bold cursor-pointer ${
                                  l.verified
                                    ? "bg-[#e8f6ef] text-[#0a6b49]"
                                    : "bg-[#f4f6fa] text-[#6c7791]"
                                }`}
                              >
                                {l.verified ? "Verified" : "Standard"}
                              </button>
                            </td>
                            <td className="py-3.5 px-4 text-right">
                              <div className="inline-flex gap-1.5">
                                <button
                                  type="button"
                                  disabled={
                                    (!l.isHomeSpotlight &&
                                      (l.status !== "approved" || homeSpotlightCount >= 8)) ||
                                    (l.status !== "approved" && !l.isHomeSpotlight)
                                  }
                                  onClick={() =>
                                    updateListing(l.id, { homeSpotlight: !l.isHomeSpotlight })
                                  }
                                  title={
                                    l.isHomeSpotlight
                                      ? "Remove from Homepage Premium Spotlight"
                                      : homeSpotlightCount >= 8
                                        ? "Homepage Spotlight is full (8 / 8). Remove one first."
                                        : "Add to Homepage Premium Spotlight"
                                  }
                                  className={`w-8 h-8 rounded-lg border grid place-items-center disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer ${
                                    l.isHomeSpotlight
                                      ? "border-[#ffb627] bg-[#fff4e0] text-[#b54708]"
                                      : "border-[#e6e8ee] text-[#b54708] hover:bg-[#fff4e0]"
                                  }`}
                                >
                                  <Star
                                    className={`w-4 h-4 ${
                                      l.isHomeSpotlight ? "fill-[#ffb627] text-[#ffb627]" : ""
                                    }`}
                                  />
                                </button>
                                {l.status !== "approved" && (
                                  <button
                                    type="button"
                                    onClick={() => updateListing(l.id, { status: "approved" })}
                                    title="Approve"
                                    className="w-8 h-8 rounded-lg border border-[#e6e8ee] text-[#0f8a5f] hover:bg-[#e8f6ef] grid place-items-center cursor-pointer"
                                  >
                                    <Check className="w-4 h-4" />
                                  </button>
                                )}
                                {l.status !== "rejected" && (
                                  <button
                                    type="button"
                                    onClick={() => updateListing(l.id, { status: "rejected" })}
                                    title="Reject"
                                    className="w-8 h-8 rounded-lg border border-[#e6e8ee] text-[#d92d20] hover:bg-[#fdecea] grid place-items-center cursor-pointer"
                                  >
                                    <X className="w-4 h-4" />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => openConfigModal(l, null)}
                                  title="Edit Listing & Seller Configuration"
                                  className="w-8 h-8 rounded-lg border border-[#e6e8ee] text-[#0b1a33] hover:bg-[#f4f6fa] grid place-items-center cursor-pointer"
                                >
                                  <Edit3 className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => deleteListing(l.id)}
                                  title="Delete"
                                  className="w-8 h-8 rounded-lg border border-[#e6e8ee] text-[#d92d20] hover:bg-[#fdecea] grid place-items-center cursor-pointer"
                                >
                                  <Trash2 className="w-4 h-4" />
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
            )}

            {/* REVIEW MODERATION */}
            {view === "reviews" && (
              <div className="space-y-5">
                <div>
                  <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0f1d36]">
                    Review Moderation
                  </h1>
                  <p className="text-sm text-[#6c7791]">
                    Approve genuine buyer reviews and reject spam. Approved reviews update listing
                    ratings automatically.
                  </p>
                </div>

                {!data.reviews.length ? (
                  <div className="bg-white border border-dashed border-[#c5cad6] rounded-2xl p-12 text-center text-sm text-[#6c7791]">
                    No reviews submitted yet.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {data.reviews.map((rev) => (
                      <div
                        key={rev.id}
                        className="bg-white border border-[#e6e8ee] rounded-2xl p-5"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <b className="text-sm text-[#0f1d36]">{rev.reviewerName}</b>
                              <span className="text-xs text-[#6c7791]">{rev.reviewerEmail}</span>
                              <span
                                className={`text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full ${
                                  rev.status === "approved"
                                    ? "bg-[#e8f6ef] text-[#0a6b49]"
                                    : rev.status === "rejected"
                                      ? "bg-[#fdecea] text-[#d92d20]"
                                      : "bg-[#fff4e0] text-[#b54708]"
                                }`}
                              >
                                {rev.status}
                              </span>
                            </div>
                            <div className="flex items-center gap-1 mt-1.5">
                              {[1, 2, 3, 4, 5].map((star) => (
                                <Star
                                  key={star}
                                  className={`w-3.5 h-3.5 ${
                                    star <= rev.rating
                                      ? "fill-[#f5a300] text-[#f5a300]"
                                      : "text-[#e6e8ee]"
                                  }`}
                                />
                              ))}
                              <Link
                                href={`/listings/${rev.listingId}`}
                                target="_blank"
                                className="ml-2 text-xs font-bold text-[#0f8a5f] hover:underline"
                              >
                                {rev.listingTitle}
                              </Link>
                              <span className="text-[11px] text-[#6c7791]">
                                · {timeAgo(rev.createdAt)}
                              </span>
                            </div>
                            <p className="text-sm text-[#3b4863] mt-2 leading-relaxed">
                              {rev.comment}
                            </p>
                            {rev.sellerReply && (
                              <p className="text-xs text-[#3b4863] mt-2 bg-[#f7f8fb] border border-[#e6e8ee] rounded-xl px-3 py-2">
                                <b className="text-[#0f8a5f]">Seller reply:</b> {rev.sellerReply}
                              </p>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              disabled={moderatingReviewId === rev.id || rev.status === "approved"}
                              onClick={() => moderateReview(rev.id, "approved")}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0f8a5f] hover:bg-[#0a6b49] text-white text-xs font-bold disabled:opacity-40 cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" />
                              Approve
                            </button>
                            <button
                              type="button"
                              disabled={moderatingReviewId === rev.id || rev.status === "rejected"}
                              onClick={() => moderateReview(rev.id, "rejected")}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#e6e8ee] hover:border-[#d92d20] text-[#d92d20] text-xs font-bold disabled:opacity-40 cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                              Reject
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* REVENUE & INVOICES (MANUAL PAYMENTS) */}
            {view === "revenue" && (
              <div className="space-y-6">
                <div>
                  <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0f1d36]">
                    Revenue &amp; Invoices
                  </h1>
                  <p className="text-sm text-[#6c7791]">
                    All payments are manual (bank / wallet transfer with receipt verification).
                    Approved packages and add-on orders are counted below.
                  </p>
                </div>

                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="bg-white border border-[#e6e8ee] rounded-2xl p-5">
                    <span className="text-[11px] font-bold uppercase text-[#6c7791]">
                      Total collected
                    </span>
                    <b className="font-display text-2xl sm:text-3xl block mt-1 text-[#0f1d36]">
                      {formatRs(revenueSummary.total)}
                    </b>
                  </div>
                  <div className="bg-white border border-[#e6e8ee] rounded-2xl p-5">
                    <span className="text-[11px] font-bold uppercase text-[#6c7791]">
                      This month
                    </span>
                    <b className="font-display text-2xl sm:text-3xl block mt-1 text-[#0f8a5f]">
                      {formatRs(revenueSummary.thisMonth)}
                    </b>
                  </div>
                  <div className="bg-white border border-[#e6e8ee] rounded-2xl p-5">
                    <span className="text-[11px] font-bold uppercase text-[#6c7791]">
                      Package payments
                    </span>
                    <b className="font-display text-2xl sm:text-3xl block mt-1 text-[#0f1d36]">
                      {formatRs(revenueSummary.packageTotal)}
                    </b>
                  </div>
                  <div className="bg-white border border-[#e6e8ee] rounded-2xl p-5">
                    <span className="text-[11px] font-bold uppercase text-[#6c7791]">
                      Add-on payments
                    </span>
                    <b className="font-display text-2xl sm:text-3xl block mt-1 text-[#0f1d36]">
                      {formatRs(revenueSummary.addonTotal)}
                    </b>
                  </div>
                </div>

                <div>
                  <h2 className="font-bold text-base text-[#0f1d36] mb-3 flex items-center gap-2">
                    <Receipt className="w-4 h-4 text-[#0f8a5f]" />
                    Package Invoices ({data.invoices.length})
                  </h2>
                  <div className="bg-white border border-[#e6e8ee] rounded-2xl overflow-x-auto">
                    <table className="w-full min-w-[860px] text-left border-collapse">
                      <thead>
                        <tr className="bg-[#fafbfc] border-b border-[#e6e8ee] text-[11px] uppercase tracking-wider text-[#6c7791]">
                          <th className="py-3.5 px-4">Invoice</th>
                          <th className="py-3.5 px-4">Customer</th>
                          <th className="py-3.5 px-4">Package</th>
                          <th className="py-3.5 px-4">Payment</th>
                          <th className="py-3.5 px-4">Period</th>
                          <th className="py-3.5 px-4">Amount</th>
                          <th className="py-3.5 px-4">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#e6e8ee] text-sm">
                        {!data.invoices.length ? (
                          <tr>
                            <td colSpan={7} className="py-10 text-center text-[#6c7791]">
                              No invoices yet.
                            </td>
                          </tr>
                        ) : (
                          data.invoices.map((inv) => (
                            <tr key={inv.id} className="hover:bg-[#fafbfc]">
                              <td className="py-3.5 px-4">
                                <b className="text-xs text-[#0f1d36]">{inv.invoiceNo}</b>
                                <span className="block text-[11px] text-[#6c7791]">
                                  {new Date(inv.createdAt).toLocaleDateString("en-GB")}
                                </span>
                              </td>
                              <td className="py-3.5 px-4 text-xs text-[#3b4863]">
                                <b className="block text-[#0f1d36]">
                                  {inv.businessName || inv.userName}
                                </b>
                                {inv.userEmail}
                              </td>
                              <td className="py-3.5 px-4 text-xs font-semibold text-[#3b4863]">
                                {PACKAGES[inv.packageTier]?.name || inv.packageTier} ·{" "}
                                {inv.billingCycle === "annual" ? "Annual" : "Monthly"}
                              </td>
                              <td className="py-3.5 px-4 text-xs text-[#3b4863]">
                                {inv.paymentMethod || "-"}
                                {inv.paymentReference ? (
                                  <span className="block text-[11px] text-[#6c7791]">
                                    Ref: {inv.paymentReference}
                                  </span>
                                ) : null}
                              </td>
                              <td className="py-3.5 px-4 text-[11px] text-[#6c7791]">
                                {new Date(inv.periodStart).toLocaleDateString("en-GB")} -{" "}
                                {new Date(inv.periodEnd).toLocaleDateString("en-GB")}
                              </td>
                              <td className="py-3.5 px-4 font-bold text-xs text-[#0f1d36]">
                                {formatRs(inv.amount)}
                              </td>
                              <td className="py-3.5 px-4">
                                <span
                                  className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full uppercase ${
                                    inv.status === "paid"
                                      ? "bg-[#e8f6ef] text-[#0a6b49]"
                                      : "bg-[#fff4e0] text-[#b54708]"
                                  }`}
                                >
                                  {inv.status}
                                </span>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div>
                  <h2 className="font-bold text-base text-[#0f1d36] mb-3 flex items-center gap-2">
                    <Megaphone className="w-4 h-4 text-[#0f8a5f]" />
                    Add-on Orders ({data.addonOrders.length})
                  </h2>
                  <div className="bg-white border border-[#e6e8ee] rounded-2xl overflow-x-auto">
                    <table className="w-full min-w-[760px] text-left border-collapse">
                      <thead>
                        <tr className="bg-[#fafbfc] border-b border-[#e6e8ee] text-[11px] uppercase tracking-wider text-[#6c7791]">
                          <th className="py-3.5 px-4">Customer</th>
                          <th className="py-3.5 px-4">Listing</th>
                          <th className="py-3.5 px-4">Add-on</th>
                          <th className="py-3.5 px-4">Payment</th>
                          <th className="py-3.5 px-4">Amount</th>
                          <th className="py-3.5 px-4">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#e6e8ee] text-sm">
                        {!data.addonOrders.length ? (
                          <tr>
                            <td colSpan={6} className="py-10 text-center text-[#6c7791]">
                              No add-on orders yet.
                            </td>
                          </tr>
                        ) : (
                          data.addonOrders.map((order) => (
                            <tr key={order.id} className="hover:bg-[#fafbfc]">
                              <td className="py-3.5 px-4 text-xs text-[#3b4863]">
                                <b className="block text-[#0f1d36]">
                                  {order.businessName || order.userName}
                                </b>
                                {order.userEmail}
                              </td>
                              <td className="py-3.5 px-4 text-xs text-[#3b4863]">
                                {order.listingTitle}
                              </td>
                              <td className="py-3.5 px-4 text-xs font-semibold text-[#3b4863]">
                                {getAddon(order.addonId)?.name || order.addonId}
                              </td>
                              <td className="py-3.5 px-4 text-xs text-[#3b4863]">
                                {order.paymentMethod || "-"}
                                {order.paymentReference ? (
                                  <span className="block text-[11px] text-[#6c7791]">
                                    Ref: {order.paymentReference}
                                  </span>
                                ) : null}
                              </td>
                              <td className="py-3.5 px-4 font-bold text-xs text-[#0f1d36]">
                                {formatRs(order.amount)}
                              </td>
                              <td className="py-3.5 px-4">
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
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* USERS & PACKAGES */}
            {/* ADVERTISEMENTS */}
            {view === "ads" && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0f1d36]">
                      Advertisements
                    </h1>
                    <p className="text-sm text-[#6c7791]">
                      Manage ad spaces shown above the homepage footer and below the listing
                      detail header.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openAdModal(null)}
                    className="inline-flex items-center gap-2 bg-[#0f8a5f] hover:bg-[#0a6b49] text-white font-bold px-4 py-2.5 rounded-xl text-sm cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    New Advertisement
                  </button>
                </div>

                {!data.ads.length ? (
                  <div className="bg-white border border-dashed border-[#c5cad6] rounded-2xl p-12 text-center text-sm text-[#6c7791]">
                    No advertisements yet. Create one for the homepage footer or listing detail
                    header slot.
                  </div>
                ) : (
                  <div className="grid lg:grid-cols-2 gap-4">
                    {data.ads.map((ad) => (
                      <div
                        key={ad.id}
                        className="bg-white border border-[#e6e8ee] rounded-2xl p-5 flex flex-col gap-3"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <span className="inline-block text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-[#f4f6fa] text-[#3b4863]">
                              {AD_PLACEMENTS.find((item) => item.id === ad.placement)?.label ||
                                ad.placement}
                            </span>
                            <h3 className="font-bold text-[#0f1d36] mt-1.5">{ad.title}</h3>
                            {ad.description && (
                              <p className="text-xs text-[#6c7791] mt-1 leading-relaxed">
                                {ad.description}
                              </p>
                            )}
                          </div>
                          <span
                            className={`text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded-full shrink-0 ${
                              ad.isActive
                                ? "bg-[#e8f6ef] text-[#0a6b49]"
                                : "bg-[#fdecea] text-[#d92d20]"
                            }`}
                          >
                            {ad.isActive ? "Active" : "Paused"}
                          </span>
                        </div>
                        <div className="text-xs text-[#6c7791]">
                          CTA: <b className="text-[#3b4863]">{ad.ctaText || "Learn More"}</b> ·
                          Link: <span className="text-[#0f8a5f] break-all">{ad.linkUrl}</span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 mt-auto pt-2 border-t border-[#e6e8ee]">
                          <button
                            type="button"
                            onClick={() => openAdModal(ad)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#e6e8ee] hover:border-[#c5cad6] text-xs font-bold cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleAdActive(ad)}
                            className="px-3.5 py-2 rounded-xl border border-[#e6e8ee] hover:border-[#0f8a5f] text-xs font-bold cursor-pointer"
                          >
                            {ad.isActive ? "Pause" : "Activate"}
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteAd(ad.id)}
                            className="ml-auto inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#e6e8ee] hover:border-[#d92d20] text-[#d92d20] text-xs font-bold cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Delete
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {view === "taxonomy" && (
              <AdminTaxonomyManager
                categories={data.categories}
                cities={data.cities}
                attributes={data.attributes}
                showToast={showToast}
                onChanged={async () => {
                  const json = await fetchAdminOverview();
                  if (json) setData(json);
                }}
              />
            )}

            {view === "users" && (
              <div className="space-y-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0f1d36]">
                      Users &amp; Seller Packages
                    </h1>
                    <p className="text-sm text-[#6c7791]">
                      Add sellers directly (auto-verified, no email verification), create listings for
                      them, approve plan upgrades and manage verified sellers.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={openAddUserModal}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0f8a5f] hover:bg-[#0a6b49] text-white text-sm font-bold cursor-pointer shadow-sm shrink-0"
                  >
                    <UserPlus className="w-4 h-4" />
                    Add User / Seller
                  </button>
                </div>

                {/* Pending Package Requests */}
                {data.packageRequests.filter((r) => r.status === "pending").length > 0 && (
                  <div className="bg-white border border-[#ffb627] rounded-2xl p-6">
                    <h2 className="font-bold text-base text-[#0f1d36] mb-3 flex items-center gap-2">
                      <Package className="w-4 h-4 text-[#b54708]" />
                      Pending Package Upgrade Requests
                    </h2>
                    <div className="divide-y divide-[#e6e8ee] text-sm">
                      {data.packageRequests
                        .filter((r) => r.status === "pending")
                        .map((req) => (
                          <div
                            key={req.id}
                            className="py-3 flex flex-wrap items-center justify-between gap-4"
                          >
                            <div>
                              <b className="text-[#0f1d36]">
                                {req.businessName || req.userName}
                              </b>{" "}
                              <span className="text-xs text-[#6c7791]">
                                ({req.userEmail} · {req.userPhone})
                              </span>
                              <p className="text-xs text-[#3b4863] mt-0.5">
                                Upgrade:{" "}
                                <b>{PACKAGES[req.currentTier as PackageTier]?.name || req.currentTier}</b>{" "}
                                →{" "}
                                <b className="text-[#0f8a5f]">
                                  {PACKAGES[req.requestedTier].name} (
                                  {req.billingCycle === "annual" ? "Annual" : "Monthly"})
                                </b>
                                {req.paymentMethod ? ` · via ${req.paymentMethod}` : ""}
                                {req.paymentReference ? ` · Ref: ${req.paymentReference}` : ""}
                                {req.notes ? ` · "${req.notes}"` : ""}
                              </p>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                              {req.receiptUrl && (
                                <button
                                  type="button"
                                  onClick={() => setReceiptPreviewUrl(req.receiptUrl)}
                                  className="px-3 py-2 rounded-xl border border-[#0f8a5f] text-[#0f8a5f] hover:bg-[#e8f6ef] text-xs font-bold cursor-pointer"
                                >
                                  View Receipt
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  updateUser(req.userId, {
                                    packageTier: req.requestedTier,
                                    verified: true,
                                    requestId: req.id,
                                    requestAction: "approved",
                                  })
                                }
                                className="px-3.5 py-2 rounded-xl bg-[#0f8a5f] text-white text-xs font-bold cursor-pointer"
                              >
                                Approve {PACKAGES[req.requestedTier].name}
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  updateUser(req.userId, {
                                    requestId: req.id,
                                    requestAction: "rejected",
                                  })
                                }
                                className="px-3.5 py-2 rounded-xl border border-[#e6e8ee] text-[#d92d20] text-xs font-bold cursor-pointer"
                              >
                                Reject
                              </button>
                            </div>
                          </div>
                        ))}
                    </div>
                  </div>
                )}

                {data.addonOrders.filter((o) => o.status === "pending").length > 0 && (
                  <div className="bg-white border border-[#ffb627] rounded-2xl p-6">
                    <h2 className="font-bold text-base text-[#0f1d36] mb-3 flex items-center gap-2">
                      <Megaphone className="w-4 h-4 text-[#b54708]" />
                      Pending Add-on Orders
                    </h2>
                    <div className="divide-y divide-[#e6e8ee] text-sm">
                      {data.addonOrders
                        .filter((order) => order.status === "pending")
                        .map((order) => {
                          const addon = getAddon(order.addonId);
                          return (
                            <div
                              key={order.id}
                              className="py-3 flex flex-wrap items-center justify-between gap-4"
                            >
                              <div>
                                <b className="text-[#0f1d36]">
                                  {order.businessName || order.userName}
                                </b>
                                <span className="text-xs text-[#6c7791]">
                                  {" "}
                                  ({order.userEmail})
                                </span>
                                <p className="text-xs text-[#3b4863] mt-0.5">
                                  {addon?.name || order.addonId} (
                                  {addon?.priceLabel || formatRs(order.amount)}) for{" "}
                                  <b>{order.listingTitle}</b>
                                  {order.paymentMethod ? ` · via ${order.paymentMethod}` : ""}
                                  {order.paymentReference ? ` · Ref: ${order.paymentReference}` : ""}
                                  {order.notes ? ` · "${order.notes}"` : ""}
                                </p>
                              </div>
                              <div className="flex flex-wrap items-center gap-2">
                                {order.receiptUrl && (
                                  <button
                                    type="button"
                                    onClick={() => setReceiptPreviewUrl(order.receiptUrl)}
                                    className="px-3 py-2 rounded-xl border border-[#0f8a5f] text-[#0f8a5f] hover:bg-[#e8f6ef] text-xs font-bold cursor-pointer"
                                  >
                                    View Receipt
                                  </button>
                                )}
                                <button
                                  type="button"
                                  disabled={resolvingAddonId === order.id}
                                  onClick={() => updateAddonOrder(order.id, "approved")}
                                  className="px-3.5 py-2 rounded-xl bg-[#0f8a5f] text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
                                >
                                  Approve Add-on
                                </button>
                                <button
                                  type="button"
                                  disabled={resolvingAddonId === order.id}
                                  onClick={() => updateAddonOrder(order.id, "rejected")}
                                  className="px-3.5 py-2 rounded-xl border border-[#e6e8ee] text-[#d92d20] text-xs font-bold disabled:opacity-50 cursor-pointer"
                                >
                                  Reject
                                </button>
                              </div>
                            </div>
                          );
                        })}
                    </div>
                  </div>
                )}

                <div className="bg-white border border-[#e6e8ee] rounded-2xl overflow-x-auto">
                  <table className="w-full min-w-[900px] text-left border-collapse">
                    <thead>
                      <tr className="bg-[#fafbfc] border-b border-[#e6e8ee] text-[11px] uppercase tracking-wider text-[#6c7791]">
                        <th className="py-3.5 px-4">User / Business</th>
                        <th className="py-3.5 px-4">Role</th>
                        <th className="py-3.5 px-4">Package Tier</th>
                        <th className="py-3.5 px-4">Verified</th>
                        <th className="py-3.5 px-4">Activity</th>
                        <th className="py-3.5 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#e6e8ee] text-sm">
                      {data.users.map((u) => (
                        <tr key={u.id} className="hover:bg-[#fafbfc]">
                          <td className="py-3.5 px-4">
                            <b className="block text-[#0f1d36]">{u.businessName || u.name}</b>
                            <span className="text-xs text-[#6c7791]">
                              {u.email} · {u.phone} · {u.city}
                            </span>
                          </td>
                          <td className="py-3.5 px-4">
                            <span className="text-xs font-bold uppercase px-2.5 py-0.5 rounded-full bg-[#f4f6fa] text-[#0f1d36]">
                              {u.role}
                            </span>
                          </td>
                          <td className="py-3.5 px-4">
                            <select
                              value={u.packageTier}
                              onChange={(e) =>
                                updateUser(u.id, {
                                  packageTier: e.target.value as PackageTier,
                                })
                              }
                              className="border border-[#e6e8ee] rounded-lg px-2.5 py-1.5 text-xs font-bold bg-white"
                            >
                              <option value="basic">Basic (Free)</option>
                              <option value="featured">Pro Seller (Rs 500)</option>
                              <option value="premium">Business Elite (Rs 1,500)</option>
                            </select>
                          </td>
                          <td className="py-3.5 px-4">
                            <button
                              type="button"
                              onClick={() => updateUser(u.id, { verified: !u.verified })}
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold cursor-pointer ${
                                u.verified
                                  ? "bg-[#e8f6ef] text-[#0a6b49]"
                                  : "bg-[#f4f6fa] text-[#6c7791]"
                              }`}
                            >
                              <ShieldCheck className="w-3.5 h-3.5" />
                              {u.verified ? "Verified" : "Unverified"}
                            </button>
                          </td>
                          <td className="py-3.5 px-4 text-xs text-[#6c7791]">
                            {u.role === "buyer" ? (
                              <span>{u.buyerRevealsCount} seller contacts revealed</span>
                            ) : (
                              <span>
                                {u.listingsCount} listings · {u.sellerLeadsCount} buyer leads
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              {u.role !== "buyer" && (
                                <button
                                  type="button"
                                  onClick={() => openCreateListingModal(u)}
                                  title="Add listing for this seller"
                                  aria-label={`Add listing for ${u.businessName || u.name}`}
                                  className="w-8 h-8 rounded-lg border border-[#0f8a5f] text-[#0f8a5f] hover:bg-[#e8f6ef] inline-grid place-items-center cursor-pointer"
                                >
                                  <Plus className="w-4 h-4" />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => openConfigModal(null, u)}
                                title="Edit User Settings"
                                className="w-8 h-8 rounded-lg border border-[#e6e8ee] text-[#0b1a33] hover:bg-[#f4f6fa] inline-grid place-items-center cursor-pointer"
                              >
                                <Edit3 className="w-4 h-4" />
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
          </>
        )}
        </main>
      </div>

      {/* ADMIN COMMAND PALETTE (CTRL + K) */}
      {paletteOpen && (
        <div
          className="fixed inset-0 z-[80] bg-[#0b1a33]/55 backdrop-blur-xs flex items-start justify-center p-4 pt-[10vh]"
          onClick={() => setPaletteOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Admin search"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl bg-white border border-[#e6e8ee] rounded-3xl shadow-2xl overflow-hidden"
          >
            <div className="flex items-center gap-3 px-4 sm:px-5 py-3.5 border-b border-[#e6e8ee]">
              <Search className="w-5 h-5 text-[#0f8a5f] shrink-0" />
              <input
                autoFocus
                value={paletteQuery}
                onChange={(e) => {
                  setPaletteQuery(e.target.value);
                  setPaletteIndex(0);
                }}
                onKeyDown={handlePaletteKeyDown}
                placeholder="Search listings, users, leads, packages, reports..."
                className="flex-1 min-w-0 text-sm sm:text-base font-medium text-[#0f1d36] placeholder:text-[#9aa3b5] outline-none bg-transparent"
              />
              <kbd className="hidden sm:inline-flex px-1.5 py-0.5 rounded-md bg-[#f7f8fb] border border-[#e6e8ee] text-[10px] font-bold text-[#6c7791]">
                ESC
              </kbd>
            </div>

            <div className="max-h-[55vh] overflow-y-auto p-2">
              {paletteFlat.length === 0 ? (
                <div className="py-10 text-center px-4">
                  <p className="text-sm font-bold text-[#0f1d36]">No matches found</p>
                  <p className="text-xs text-[#6c7791] mt-1">
                    Try a listing title, user email, buyer phone or package tier.
                  </p>
                </div>
              ) : (
                paletteGroups.map((group) => (
                  <div key={group.name} className="mb-1.5 last:mb-0">
                    <p className="px-3 pt-2 pb-1 text-[10px] font-extrabold uppercase tracking-widest text-[#9aa3b5]">
                      {group.name}
                    </p>
                    <div className="space-y-0.5">
                      {group.items.map((item) => {
                        const active = paletteFlat[paletteIndex]?.id === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onMouseEnter={() => {
                              const idx = paletteFlat.findIndex((entry) => entry.id === item.id);
                              if (idx >= 0) setPaletteIndex(idx);
                            }}
                            onClick={item.action}
                            className={`w-full text-left flex items-center gap-3 px-3 py-2.5 rounded-2xl transition cursor-pointer ${
                              active ? "bg-[#e8f6ef]" : "hover:bg-[#f7f8fb]"
                            }`}
                          >
                            <span
                              className={`w-9 h-9 rounded-xl grid place-items-center shrink-0 ${
                                active
                                  ? "bg-[#0f8a5f] text-white"
                                  : "bg-[#f7f8fb] border border-[#e6e8ee] text-[#3b4863]"
                              }`}
                            >
                              {item.icon}
                            </span>
                            <span className="min-w-0 flex-1">
                              <b className="block text-sm font-bold text-[#0f1d36] truncate">
                                {item.title}
                              </b>
                              <span className="block text-xs text-[#6c7791] truncate">
                                {item.subtitle}
                              </span>
                            </span>
                            {active && (
                              <span className="text-[10px] font-bold text-[#0a6b49] bg-white border border-[#0f8a5f]/20 px-2 py-0.5 rounded-full shrink-0">
                                Enter
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="px-4 py-2.5 border-t border-[#e6e8ee] bg-[#fafbfc] flex items-center justify-between gap-2 text-[10px] font-semibold text-[#6c7791]">
              <span>Search updates as you type</span>
              <span className="hidden sm:inline">↑ ↓ navigate · Enter open · Esc close</span>
            </div>
          </div>
        </div>
      )}

      {/* ADD USER / SELLER MODAL */}
      {addUserOpen && (
        <div className="fixed inset-0 z-50 bg-[#0b1a33]/65 backdrop-blur-xs flex items-start justify-center p-4 overflow-y-auto">
          <form
            onSubmit={createAdminUser}
            className="bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-8 my-auto shadow-2xl space-y-5"
          >
            <div className="flex items-center justify-between gap-3 border-b border-[#e6e8ee] pb-4">
              <div>
                <h2 className="font-display text-2xl font-extrabold text-[#0f1d36]">
                  Add User / Seller
                </h2>
                <p className="text-xs text-[#6c7791]">
                  Create a seller (or buyer/admin) account directly. Admin-created accounts are
                  marked verified instantly — no email verification required.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAddUserOpen(false)}
                className="p-2 rounded-xl hover:bg-[#f7f8fb] cursor-pointer"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#3b4863] mb-1">Account Role *</label>
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value as typeof newRole)}
                  className="w-full border border-[#e6e8ee] rounded-xl px-3 py-2.5 text-sm bg-white outline-none focus:border-[#0f8a5f]"
                >
                  <option value="seller">Seller</option>
                  <option value="buyer">Buyer</option>
                  <option value="admin">Admin</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-[#3b4863] mb-1">Full Name *</label>
                <input
                  required
                  minLength={2}
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. Ahmed Khan"
                  className="w-full border border-[#e6e8ee] rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-[#0f8a5f]"
                />
              </div>
              {newRole !== "buyer" && (
                <div>
                  <label className="block text-xs font-bold text-[#3b4863] mb-1">
                    Business / Store Name
                  </label>
                  <input
                    value={newBizName}
                    onChange={(e) => setNewBizName(e.target.value)}
                    placeholder="e.g. Ahmed Electronics"
                    className="w-full border border-[#e6e8ee] rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-[#0f8a5f]"
                  />
                </div>
              )}
              <div>
                <label className="block text-xs font-bold text-[#3b4863] mb-1">Email ID *</label>
                <input
                  type="email"
                  required
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="seller@example.com"
                  autoComplete="off"
                  className="w-full border border-[#e6e8ee] rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-[#0f8a5f]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#3b4863] mb-1">
                  Phone Number *
                </label>
                <input
                  required
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  placeholder="0300-1234567"
                  className="w-full border border-[#e6e8ee] rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-[#0f8a5f]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#3b4863] mb-1">City</label>
                <select
                  value={newCity}
                  onChange={(e) => setNewCity(e.target.value)}
                  className="w-full border border-[#e6e8ee] rounded-xl px-3 py-2.5 text-sm bg-white outline-none focus:border-[#0f8a5f]"
                >
                  {CITIES.map((c) => (
                    <option key={c.name} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              {newRole !== "buyer" && (
                <div>
                  <label className="block text-xs font-bold text-[#3b4863] mb-1">
                    Package Tier
                  </label>
                  <select
                    value={newTier}
                    onChange={(e) => setNewTier(e.target.value as PackageTier)}
                    className="w-full border border-[#e6e8ee] rounded-xl px-3 py-2.5 text-sm bg-white outline-none focus:border-[#0f8a5f]"
                  >
                    <option value="basic">Basic (Free)</option>
                    <option value="featured">Pro Seller (Rs 500)</option>
                    <option value="premium">Business Elite (Rs 1,500)</option>
                  </select>
                </div>
              )}
              <div className={newRole === "buyer" ? "" : "sm:col-span-2"}>
                <label className="block text-xs font-bold text-[#3b4863] mb-1">
                  Login Password *
                </label>
                <div className="flex gap-2">
                  <input
                    required
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Minimum 8 characters"
                    autoComplete="new-password"
                    className="flex-1 min-w-0 border border-[#e6e8ee] rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-[#0f8a5f]"
                  />
                  <button
                    type="button"
                    onClick={generateStrongPassword}
                    className="px-3.5 py-2.5 rounded-xl border border-[#e6e8ee] text-xs font-bold text-[#0b1a33] hover:bg-[#f4f6fa] cursor-pointer shrink-0"
                  >
                    Generate
                  </button>
                </div>
                <p className="text-[11px] text-[#6c7791] mt-1">
                  Share this password with the seller — they can sign in right away with their email.
                </p>
              </div>
            </div>

            <div className="space-y-2.5 bg-[#f7f8fb] border border-[#e6e8ee] rounded-2xl p-4">
              <label className="flex items-start gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={newVerified}
                  onChange={(e) => setNewVerified(e.target.checked)}
                  className="w-4 h-4 mt-0.5 accent-[#0f8a5f]"
                />
                <span className="text-sm font-semibold text-[#0f1d36]">
                  Mark as Verified (skips email verification)
                  <span className="block text-xs font-normal text-[#6c7791]">
                    Account and all its listings get the Verified badge immediately.
                  </span>
                </span>
              </label>
              {newRole !== "buyer" && (
                <label className="flex items-start gap-2.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={newWithListing}
                    onChange={(e) => setNewWithListing(e.target.checked)}
                    className="w-4 h-4 mt-0.5 accent-[#0f8a5f]"
                  />
                  <span className="text-sm font-semibold text-[#0f1d36]">
                    Add a listing for this {newRole} right after creating the account
                    <span className="block text-xs font-normal text-[#6c7791]">
                      Opens the listing form with this seller preselected.
                    </span>
                  </span>
                </label>
              )}
            </div>

            {addUserError && (
              <div className="bg-[#fdecea] text-[#d92d20] text-xs font-semibold p-3 rounded-xl">
                {addUserError}
              </div>
            )}

            <div className="flex justify-end gap-2.5 pt-2 border-t border-[#e6e8ee]">
              <button
                type="button"
                onClick={() => setAddUserOpen(false)}
                className="px-4 py-2.5 rounded-xl border border-[#e6e8ee] text-sm font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creatingUser}
                className="px-6 py-2.5 rounded-xl bg-[#0f8a5f] hover:bg-[#0a6b49] disabled:opacity-60 text-white text-sm font-bold cursor-pointer"
              >
                {creatingUser
                  ? "Creating…"
                  : newWithListing && newRole !== "buyer"
                    ? "Create & Add Listing"
                    : "Create User"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* COMPLETE EDIT LISTING & USER CONFIGURATION MODAL */}
      {editModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#0b1a33]/65 backdrop-blur-xs flex items-start justify-center p-4 overflow-y-auto">
          <form
            onSubmit={saveCompleteConfig}
            className="bg-white rounded-3xl max-w-3xl w-full p-6 sm:p-8 my-auto shadow-2xl space-y-6"
          >
            <div className="flex items-center justify-between border-b border-[#e6e8ee] pb-4">
              <div>
                <h2 className="font-display text-2xl font-extrabold text-[#0f1d36]">
                  {editListingId
                    ? "Edit Listing & Seller Configuration"
                    : createForUserId
                      ? "Add Listing for Seller"
                      : "Edit User Configuration"}
                </h2>
                <p className="text-xs text-[#6c7791]">
                  {createForUserId
                    ? "Create a listing on behalf of this seller. It goes live immediately unless marked pending."
                    : "Configure complete listing settings and user/seller account permissions."}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditModalOpen(false)}
                className="p-2 rounded-xl hover:bg-[#f7f8fb] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {createForUserId && (
              <div className="flex items-center gap-2.5 bg-[#e8f6ef] border border-[#b7e4d0] rounded-xl px-4 py-3 text-sm text-[#0a6b49]">
                <UserPlus className="w-4 h-4 shrink-0" />
                <span className="font-semibold">
                  Adding listing for:{" "}
                  <b>
                    {(() => {
                      const seller = data?.users.find((u) => u.id === createForUserId);
                      return seller ? `${seller.businessName || seller.name} (${seller.email})` : "Seller";
                    })()}
                  </b>
                </span>
              </div>
            )}

            {(editListingId || createForUserId) && (
              <div className="space-y-4">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#0f8a5f]">
                  {createForUserId ? "Listing Details" : "Listing Configuration"}
                </h3>
                <div>
                  <label className="block text-xs font-bold text-[#3b4863] mb-2">
                    Listing Images ({elImages.length})
                  </label>
                  {elImages.length === 0 ? (
                    <p className="text-xs text-[#6c7791] bg-[#f7f8fb] border border-[#e6e8ee] rounded-xl px-3.5 py-3">
                      {createForUserId
                        ? "No photos added yet. Add photos using the button below."
                        : "No images on this listing."}
                    </p>
                  ) : (
                    <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
                      {elImages.map((img, idx) => (
                        <div
                          key={`${img}-${idx}`}
                          className="relative group rounded-xl overflow-hidden border border-[#e6e8ee] bg-[#f7f8fb] aspect-square"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={img}
                            alt={`Listing image ${idx + 1}`}
                            className="w-full h-full object-cover"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setElImages((prev) => prev.filter((_, i) => i !== idx))
                            }
                            title="Delete image"
                            aria-label={`Delete image ${idx + 1}`}
                            className="absolute top-1.5 right-1.5 w-7 h-7 rounded-lg bg-[#d92d20] text-white grid place-items-center shadow-md hover:bg-[#b42318] cursor-pointer"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                  {createForUserId && (
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <label
                        className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-dashed border-[#0f8a5f] text-[#0f8a5f] hover:bg-[#e8f6ef] text-xs font-bold cursor-pointer ${
                          uploadingListingImages || elImages.length >= 10
                            ? "opacity-60 pointer-events-none"
                            : ""
                        }`}
                      >
                        <Plus className="w-4 h-4" />
                        {uploadingListingImages ? "Uploading…" : "Add Photos"}
                        <input
                          type="file"
                          accept="image/*"
                          multiple
                          className="hidden"
                          onChange={handleAdminListingImages}
                          disabled={uploadingListingImages || elImages.length >= 10}
                        />
                      </label>
                      <span className="text-[11px] text-[#6c7791]">
                        Up to 10 photos (JPG, PNG, WEBP). {elImages.length}/10 added.
                      </span>
                    </div>
                  )}
                  <p className="text-[11px] text-[#6c7791] mt-2">
                    {createForUserId
                      ? "Click the X on a photo to remove it before publishing."
                      : "Click the X on an image to remove it, then click Save All Settings."}
                  </p>
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-[#3b4863] mb-1">Title</label>
                    <input
                      required
                      value={elTitle}
                      onChange={(e) => setElTitle(e.target.value)}
                      className="w-full border border-[#e6e8ee] rounded-xl px-3.5 py-2 text-sm outline-none focus:border-[#0f8a5f]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#3b4863] mb-1">Category</label>
                    <select
                      value={elCat}
                      onChange={(e) => {
                        const nextCat = e.target.value;
                        setElCat(nextCat);
                        const nextSubs = (data?.categories ?? []).filter(
                          (c) => c.parentId === nextCat && c.isActive
                        );
                        setElSubcat(nextSubs[0]?.id || "");
                      }}
                      className="w-full border border-[#e6e8ee] rounded-xl px-3 py-2 text-sm bg-white"
                    >
                      {((data?.categories?.filter((c) => !c.parentId).length ?? 0) > 0
                        ? data!.categories
                            .filter((c) => !c.parentId && (c.isActive || c.id === elCat))
                            .map((c) => ({ id: c.id, name: c.name }))
                        : CATEGORIES.map((c) => ({ id: c.id, name: c.name }))
                      ).map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#3b4863] mb-1">Subcategory</label>
                    <select
                      value={elSubcat}
                      onChange={(e) => setElSubcat(e.target.value)}
                      className="w-full border border-[#e6e8ee] rounded-xl px-3 py-2 text-sm bg-white"
                    >
                      <option value="">Select subcategory</option>
                      {(data?.categories ?? [])
                        .filter(
                          (c) =>
                            c.parentId === elCat && (c.isActive || c.id === elSubcat)
                        )
                        .map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#3b4863] mb-1">City</label>
                    <select
                      value={elCity}
                      onChange={(e) => setElCity(e.target.value)}
                      className="w-full border border-[#e6e8ee] rounded-xl px-3 py-2 text-sm bg-white"
                    >
                      {CITIES.map((c) => (
                        <option key={c.name} value={c.name}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#3b4863] mb-1">Area</label>
                    <input
                      value={elArea}
                      onChange={(e) => setElArea(e.target.value)}
                      className="w-full border border-[#e6e8ee] rounded-xl px-3.5 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#3b4863] mb-1">
                      Listing Phone
                    </label>
                    <input
                      required
                      value={elPhone}
                      onChange={(e) => setElPhone(e.target.value)}
                      className="w-full border border-[#e6e8ee] rounded-xl px-3.5 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#3b4863] mb-1">Price (Rs)</label>
                    <input
                      type="number"
                      min={0}
                      value={elPrice}
                      onChange={(e) => setElPrice(e.target.value)}
                      className="w-full border border-[#e6e8ee] rounded-xl px-3.5 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#3b4863] mb-1">Unit</label>
                    <input
                      value={elUnit}
                      onChange={(e) => setElUnit(e.target.value)}
                      className="w-full border border-[#e6e8ee] rounded-xl px-3.5 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#3b4863] mb-1">Condition</label>
                    <select
                      value={elCond}
                      onChange={(e) => setElCond(e.target.value as typeof elCond)}
                      className="w-full border border-[#e6e8ee] rounded-xl px-3 py-2 text-sm bg-white"
                    >
                      <option value="new">New</option>
                      <option value="used">Used</option>
                      <option value="service">Service</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#3b4863] mb-1">
                      Video URL (YouTube / MP4)
                    </label>
                    <input
                      value={elVideoUrl}
                      onChange={(e) => setElVideoUrl(e.target.value)}
                      placeholder="https://www.youtube.com/watch?v=..."
                      className="w-full border border-[#e6e8ee] rounded-xl px-3.5 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#3b4863] mb-1">Status</label>
                    <select
                      value={elStatus}
                      onChange={(e) => setElStatus(e.target.value as typeof elStatus)}
                      className="w-full border border-[#e6e8ee] rounded-xl px-3 py-2 text-sm bg-white"
                    >
                      <option value="approved">
                        {createForUserId ? "Approved (live immediately)" : "Approved"}
                      </option>
                      <option value="pending">Pending</option>
                      {!createForUserId && (
                        <>
                          <option value="rejected">Rejected</option>
                          <option value="sold">Sold</option>
                        </>
                      )}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#3b4863] mb-1">
                      Listing Package Tier
                    </label>
                    <select
                      value={elTier}
                      onChange={(e) => setElTier(e.target.value as PackageTier)}
                      className="w-full border border-[#e6e8ee] rounded-xl px-3 py-2 text-sm bg-white"
                    >
                      <option value="basic">Basic</option>
                      <option value="featured">Featured</option>
                      <option value="premium">Premium</option>
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-[#3b4863] mb-1">
                      Description
                    </label>
                    <textarea
                      rows={2}
                      value={elDesc}
                      onChange={(e) => setElDesc(e.target.value)}
                      className="w-full border border-[#e6e8ee] rounded-xl px-3.5 py-2 text-sm"
                    />
                  </div>
                  <label className="inline-flex items-center gap-2 text-sm font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={elVerified}
                      onChange={(e) => setElVerified(e.target.checked)}
                      className="w-4 h-4 accent-[#0f8a5f]"
                    />
                    Listing Verified Badge
                  </label>
                </div>
              </div>
            )}

            {editUserId && (
              <div className="space-y-4 pt-4 border-t border-[#e6e8ee]">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#0b1a33]">
                  User / Seller Account Settings
                </h3>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-[#3b4863] mb-1">Full Name</label>
                    <input
                      required
                      value={euName}
                      onChange={(e) => setEuName(e.target.value)}
                      className="w-full border border-[#e6e8ee] rounded-xl px-3.5 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#3b4863] mb-1">
                      Business / Store Name
                    </label>
                    <input
                      value={euBizName}
                      onChange={(e) => setEuBizName(e.target.value)}
                      className="w-full border border-[#e6e8ee] rounded-xl px-3.5 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#3b4863] mb-1">Email ID</label>
                    <input
                      type="email"
                      required
                      value={euEmail}
                      onChange={(e) => setEuEmail(e.target.value)}
                      className="w-full border border-[#e6e8ee] rounded-xl px-3.5 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#3b4863] mb-1">
                      Account Phone
                    </label>
                    <input
                      required
                      value={euPhone}
                      onChange={(e) => setEuPhone(e.target.value)}
                      className="w-full border border-[#e6e8ee] rounded-xl px-3.5 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#3b4863] mb-1">City</label>
                    <select
                      value={euCity}
                      onChange={(e) => setEuCity(e.target.value)}
                      className="w-full border border-[#e6e8ee] rounded-xl px-3 py-2 text-sm bg-white"
                    >
                      {CITIES.map((c) => (
                        <option key={c.name} value={c.name}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#3b4863] mb-1">Role</label>
                    <select
                      value={euRole}
                      onChange={(e) => setEuRole(e.target.value as typeof euRole)}
                      className="w-full border border-[#e6e8ee] rounded-xl px-3 py-2 text-sm bg-white"
                    >
                      <option value="buyer">Buyer</option>
                      <option value="seller">Seller</option>
                      <option value="admin">Admin</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#3b4863] mb-1">
                      Account Package Tier
                    </label>
                    <select
                      value={euTier}
                      onChange={(e) => setEuTier(e.target.value as PackageTier)}
                      className="w-full border border-[#e6e8ee] rounded-xl px-3 py-2 text-sm bg-white"
                    >
                      <option value="basic">Basic (Free)</option>
                      <option value="featured">Featured (Rs 1,499)</option>
                      <option value="premium">Premium (Rs 3,999)</option>
                    </select>
                  </div>
                  <label className="inline-flex items-center gap-2 text-sm font-semibold cursor-pointer pt-5">
                    <input
                      type="checkbox"
                      checked={euVerified}
                      onChange={(e) => setEuVerified(e.target.checked)}
                      className="w-4 h-4 accent-[#0f8a5f]"
                    />
                    Verified Seller Account
                  </label>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-[#3b4863] mb-1">
                      Reset Password (optional)
                    </label>
                    <input
                      type="text"
                      value={euPassword}
                      onChange={(e) => setEuPassword(e.target.value)}
                      placeholder="Leave blank to keep current password (min 8 characters)"
                      autoComplete="new-password"
                      className="w-full border border-[#e6e8ee] rounded-xl px-3.5 py-2 text-sm"
                    />
                    <p className="text-[11px] text-[#6c7791] mt-1">
                      Set a new password here if the seller forgot theirs — they can sign in with it
                      immediately, no email verification needed.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {createError && (
              <div className="bg-[#fdecea] text-[#d92d20] text-xs font-semibold p-3 rounded-xl">
                {createError}
              </div>
            )}

            <div className="flex justify-end gap-2.5 pt-4 border-t border-[#e6e8ee]">
              <button
                type="button"
                onClick={() => setEditModalOpen(false)}
                className="px-4 py-2.5 rounded-xl border border-[#e6e8ee] text-sm font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingConfig}
                className="px-6 py-2.5 rounded-xl bg-[#0f8a5f] hover:bg-[#0a6b49] disabled:opacity-60 text-white text-sm font-bold cursor-pointer"
              >
                {savingConfig
                  ? "Saving…"
                  : createForUserId
                    ? elStatus === "pending"
                      ? "Create Listing (Pending)"
                      : "Publish Listing"
                    : "Save All Settings"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ADVERTISEMENT EDITOR MODAL */}
      {adModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#0b1a33]/65 backdrop-blur-xs flex items-start justify-center p-4 overflow-y-auto">
          <form
            onSubmit={saveAd}
            className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 my-auto shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-2xl font-extrabold text-[#0f1d36]">
                {editingAdId ? "Edit Advertisement" : "New Advertisement"}
              </h2>
              <button
                type="button"
                onClick={() => setAdModalOpen(false)}
                className="p-2 rounded-xl hover:bg-[#f7f8fb] cursor-pointer"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#3b4863] mb-1">Title *</label>
              <input
                required
                maxLength={160}
                value={adTitle}
                onChange={(e) => setAdTitle(e.target.value)}
                placeholder="e.g. Grow your business with FindKero"
                className="w-full border border-[#e6e8ee] rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-[#0f8a5f]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#3b4863] mb-1">
                Description (optional)
              </label>
              <textarea
                rows={2}
                maxLength={400}
                value={adDescription}
                onChange={(e) => setAdDescription(e.target.value)}
                placeholder="Short supporting line shown under the title"
                className="w-full border border-[#e6e8ee] rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-[#0f8a5f]"
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#3b4863] mb-1">
                  Placement *
                </label>
                <select
                  value={adPlacement}
                  onChange={(e) =>
                    setAdPlacement(e.target.value as "home_footer" | "listing_detail")
                  }
                  className="w-full border border-[#e6e8ee] rounded-xl px-3 py-2.5 text-sm bg-white outline-none focus:border-[#0f8a5f]"
                >
                  {AD_PLACEMENTS.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-[#3b4863] mb-1">
                  CTA Button Text
                </label>
                <input
                  maxLength={60}
                  value={adCta}
                  onChange={(e) => setAdCta(e.target.value)}
                  placeholder="e.g. View Packages"
                  className="w-full border border-[#e6e8ee] rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-[#0f8a5f]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#3b4863] mb-1">Link URL *</label>
              <input
                required
                maxLength={500}
                value={adLink}
                onChange={(e) => setAdLink(e.target.value)}
                placeholder="/#packages or https://example.com"
                className="w-full border border-[#e6e8ee] rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-[#0f8a5f]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#3b4863] mb-1">
                Image URL (optional)
              </label>
              <input
                maxLength={500}
                value={adImage}
                onChange={(e) => setAdImage(e.target.value)}
                placeholder="/api/uploads/logos/... or https://..."
                className="w-full border border-[#e6e8ee] rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-[#0f8a5f]"
              />
            </div>

            <label className="flex items-center gap-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={adActive}
                onChange={(e) => setAdActive(e.target.checked)}
                className="w-4 h-4 accent-[#0f8a5f]"
              />
              <span className="text-sm font-semibold text-[#3b4863]">
                Active (show this advertisement on the site)
              </span>
            </label>

            {adError && (
              <div className="bg-[#fdecea] text-[#d92d20] text-xs font-semibold p-3 rounded-xl">
                {adError}
              </div>
            )}

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setAdModalOpen(false)}
                className="px-4 py-2.5 rounded-xl border border-[#e6e8ee] text-sm font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingAd}
                className="px-6 py-2.5 rounded-xl bg-[#0f8a5f] hover:bg-[#0a6b49] disabled:opacity-60 text-white text-sm font-bold cursor-pointer"
              >
                {savingAd ? "Saving…" : editingAdId ? "Save Changes" : "Create Advertisement"}
              </button>
            </div>
          </form>
        </div>
      )}

      {receiptPreviewUrl && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          onClick={() => setReceiptPreviewUrl(null)}
        >
          <div
            className="bg-white rounded-3xl p-4 max-w-xl w-full relative"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-display text-lg font-extrabold text-[#0f1d36]">
                Payment Receipt Screenshot
              </h3>
              <button
                type="button"
                onClick={() => setReceiptPreviewUrl(null)}
                className="p-1.5 rounded-lg hover:bg-[#f7f8fb] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={receiptPreviewUrl}
              alt="Payment receipt"
              className="w-full max-h-[75vh] object-contain rounded-2xl bg-[#f7f8fb]"
            />
          </div>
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
