import { NextResponse, type NextRequest } from "next/server";
import {
  deleteBudgetCategory,
  ensureDatasetLoaded,
  persistDataset,
  updateCategoryBudgetLimits,
  upsertBudgetCategory,
} from "../../../server/state/runtime-store";

export async function POST(req: NextRequest) {
  const body = (await req.json()) as {
    limits?: { slug: string; limitReais: number | string }[];
    category?: {
      slug?: string;
      name: string;
      limitReais: number | string;
      isFixed?: boolean;
      colorHex?: string;
    };
  };

  await ensureDatasetLoaded();

  if (body.category && body.category.name) {
    const cat = upsertBudgetCategory(body.category);
    await persistDataset();
    return NextResponse.json({
      ok: true,
      category: { ...cat, budgetLimitCents: cat.budgetLimitCents.toString() },
    });
  }

  if (Array.isArray(body.limits) && body.limits.length > 0) {
    updateCategoryBudgetLimits(body.limits);
    await persistDataset();
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Datos de presupuesto inválidos" }, { status: 400 });
}

export async function DELETE(req: NextRequest) {
  const slug = req.nextUrl.searchParams.get("slug");
  if (!slug) {
    return NextResponse.json({ error: "Falta slug del presupuesto" }, { status: 400 });
  }
  await ensureDatasetLoaded();
  deleteBudgetCategory(slug);
  await persistDataset();
  return NextResponse.json({ ok: true });
}
