import type { RowDataPacket } from "mysql2/promise";
import { dbQuery } from "@/lib/db";
import type { CategoryAttributeDef } from "@/lib/attributes";

export interface TaxonomyCategory {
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

export interface TaxonomyCity {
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

export interface TaxonomyAttribute {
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

function toIso(value: unknown): string {
  return value instanceof Date ? value.toISOString() : String(value ?? "");
}

function parseOptions(raw: unknown): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(String(raw));
    if (Array.isArray(parsed)) {
      return parsed.map((item) => String(item).trim()).filter(Boolean);
    }
  } catch {
    // ignore invalid JSON
  }
  return [];
}

const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

export function cleanColor(value: unknown, fallback: string): string {
  const raw = String(value ?? "").trim();
  return HEX_COLOR.test(raw) ? raw : fallback;
}

export function slugifyTaxonomy(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

export function cleanOptions(raw: unknown): string[] {
  const list = Array.isArray(raw)
    ? raw.map((item) => String(item))
    : String(raw ?? "").split(",");
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of list) {
    const value = item.trim().slice(0, 80);
    if (!value || seen.has(value.toLowerCase())) continue;
    seen.add(value.toLowerCase());
    result.push(value);
  }
  return result.slice(0, 30);
}

export async function getAllTaxonomy(): Promise<{
  categories: TaxonomyCategory[];
  cities: TaxonomyCity[];
  attributes: TaxonomyAttribute[];
}> {
  const [categoryRows, cityRows, attributeRows] = await Promise.all([
    dbQuery<RowDataPacket[]>(
      `SELECT c.*,
              (SELECT COUNT(*) FROM listings l
                WHERE (c.parent_id IS NULL AND l.category = c.id)
                   OR (c.parent_id IS NOT NULL AND l.subcategory = c.id)) AS listings_count
       FROM categories c
       ORDER BY (c.parent_id IS NULL) DESC, c.sort_order ASC, c.name ASC`
    ),
    dbQuery<RowDataPacket[]>(
      `SELECT c.*,
              (SELECT COUNT(*) FROM listings l WHERE l.city = c.name) AS listings_count
       FROM cities c
       ORDER BY c.sort_order ASC, c.name ASC`
    ),
    dbQuery<RowDataPacket[]>(
      `SELECT * FROM category_attributes
       ORDER BY category_id ASC, sort_order ASC, label ASC`
    ),
  ]);

  return {
    categories: categoryRows.map((row) => ({
      id: String(row.id),
      parentId: row.parent_id ? String(row.parent_id) : null,
      name: String(row.name),
      shortName: String(row.short_name),
      description: row.description ? String(row.description) : null,
      gradientFrom: String(row.gradient_from || "#0f8a5f"),
      gradientTo: String(row.gradient_to || "#0b1a33"),
      sortOrder: Number(row.sort_order ?? 0),
      isActive: Boolean(row.is_active),
      listingsCount: Number(row.listings_count ?? 0),
      createdAt: toIso(row.created_at),
      updatedAt: toIso(row.updated_at),
    })),
    cities: cityRows.map((row) => ({
      id: String(row.id),
      name: String(row.name),
      image: row.image ? String(row.image) : null,
      gradientFrom: String(row.gradient_from || "#0f8a5f"),
      gradientTo: String(row.gradient_to || "#0b1a33"),
      sortOrder: Number(row.sort_order ?? 0),
      isActive: Boolean(row.is_active),
      listingsCount: Number(row.listings_count ?? 0),
      createdAt: toIso(row.created_at),
      updatedAt: toIso(row.updated_at),
    })),
    attributes: attributeRows.map((row) => ({
      id: String(row.id),
      categoryId: String(row.category_id),
      key: String(row.attr_key),
      label: String(row.label),
      placeholder: row.placeholder ? String(row.placeholder) : null,
      inputType: row.input_type === "select" ? "select" : "text",
      options: parseOptions(row.options_json),
      sortOrder: Number(row.sort_order ?? 0),
      isActive: Boolean(row.is_active),
      createdAt: toIso(row.created_at),
      updatedAt: toIso(row.updated_at),
    })),
  };
}

/** Active major (top-level) category ids. */
export async function getActiveCategoryIds(): Promise<Set<string>> {
  const rows = await dbQuery<RowDataPacket[]>(
    "SELECT id FROM categories WHERE is_active = 1 AND parent_id IS NULL"
  );
  return new Set(rows.map((row) => String(row.id)));
}

export async function isValidActiveSubcategory(
  categoryId: string,
  subcategoryId: string
): Promise<boolean> {
  if (!categoryId || !subcategoryId) return false;
  const rows = await dbQuery<RowDataPacket[]>(
    "SELECT 1 FROM categories WHERE id = ? AND parent_id = ? AND is_active = 1 LIMIT 1",
    [subcategoryId, categoryId]
  );
  return rows.length > 0;
}

export async function getFirstActiveSubcategory(categoryId: string): Promise<string | null> {
  const rows = await dbQuery<RowDataPacket[]>(
    `SELECT id FROM categories
     WHERE parent_id = ? AND is_active = 1
     ORDER BY sort_order ASC, name ASC LIMIT 1`,
    [categoryId]
  );
  return rows[0]?.id ? String(rows[0].id) : null;
}

export async function getActiveAttributeDefs(
  categoryId: string
): Promise<CategoryAttributeDef[]> {
  const rows = await dbQuery<RowDataPacket[]>(
    `SELECT * FROM category_attributes WHERE category_id = ? AND is_active = 1 ORDER BY sort_order ASC, label ASC`,
    [categoryId]
  );
  return rows.map((row) => {
    const options = parseOptions(row.options_json);
    return {
      key: String(row.attr_key),
      label: String(row.label),
      placeholder: row.placeholder ? String(row.placeholder) : String(row.label),
      ...(row.input_type === "select" && options.length > 0 ? { options } : {}),
    };
  });
}
