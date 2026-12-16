import { NextResponse } from "next/server";
import { getAllTaxonomy } from "@/lib/taxonomy";

export async function GET() {
  try {
    const taxonomy = await getAllTaxonomy();
    const activeCategories = taxonomy.categories.filter((c) => c.isActive);
    const activeCities = taxonomy.cities.filter((c) => c.isActive);
    const activeAttributes = taxonomy.attributes.filter((a) => a.isActive);
    return NextResponse.json({
      ok: true,
      categories: activeCategories.map((c) => ({
        id: c.id,
        parentId: c.parentId,
        name: c.name,
        shortName: c.shortName,
        description: c.description,
        gradient: [c.gradientFrom, c.gradientTo],
      })),
      cities: activeCities.map((c) => ({
        id: c.id,
        name: c.name,
        image: c.image,
        gradient: [c.gradientFrom, c.gradientTo],
      })),
      attributes: activeAttributes.map((a) => ({
        id: a.id,
        categoryId: a.categoryId,
        key: a.key,
        label: a.label,
        placeholder: a.placeholder,
        options: a.options,
      })),
    });
  } catch (error) {
    console.error("GET /api/taxonomy error:", error);
    return NextResponse.json({ error: "Could not load taxonomy." }, { status: 500 });
  }
}
