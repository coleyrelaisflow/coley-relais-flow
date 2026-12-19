import { createFileRoute } from "@tanstack/react-router";
import { Minus, Plus, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { AppShell } from "@/components/AppShell";
import { Card, Empty, Field, fieldClass, LoadState } from "@/components/bits";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useDeleteProduct, useProducts, useSaveProduct, useUpdateProduct } from "@/lib/data";
import { DEFAULT_LOW_STOCK, formatFcfa, isLowStock, parseAmount } from "@/lib/domain";

export const Route = createFileRoute("/stock")({
  head: () => ({
    meta: [
      { title: "Stock — COLEY RELAIS FLOW" },
      { name: "description", content: "Vos articles, leur prix, leur stock et les alertes de stock bas." },
      { property: "og:title", content: "Stock — COLEY RELAIS FLOW" },
      { property: "og:description", content: "Vos articles, leur prix, leur stock et les alertes de stock bas." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => (
    <AppShell title="Stock">
      <Stock />
    </AppShell>
  ),
});

const iconButton =
  "flex size-12 items-center justify-center rounded-xl border border-input bg-card disabled:opacity-50";

function Stock() {
  const products = useProducts();
  const add = useSaveProduct();
  const update = useUpdateProduct();
  const remove = useDeleteProduct();
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [stock, setStock] = useState("");
  const [threshold, setThreshold] = useState(String(DEFAULT_LOW_STOCK));
  const failed = () => toast.error("Enregistrement impossible. Réessayez.");

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (name.trim() === "") return;
    add.mutate(
      {
        name: name.trim(),
        price: parseAmount(price),
        stock: parseAmount(stock),
        low_stock_threshold: parseAmount(threshold),
      },
      {
        onSuccess: () => {
          toast.success("Article ajouté");
          setName("");
          setPrice("");
          setStock("");
        },
        onError: failed,
      },
    );
  };

  return (
    <>
      <LoadState
        isPending={products.isPending}
        isError={products.isError}
        onRetry={() => void products.refetch()}
      >
        {(products.data ?? []).length === 0 ? (
          <Empty
            title="Aucun article"
            text="Ajoutez vos articles ci-dessous pour être prévenu quand le stock est bas."
          />
        ) : (
          (products.data ?? []).map((product) => (
            <Card key={product.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
              <div className="min-w-0">
                <p className="truncate font-bold">{product.name}</p>
                <p className="text-sm text-muted-foreground">{formatFcfa(product.price)}</p>
                {isLowStock(product) ? (
                  <p className="text-sm font-bold text-destructive">
                    {product.stock <= 0 ? "Rupture de stock" : "Stock faible"}
                  </p>
                ) : null}
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  aria-label={"Retirer 1 de " + product.name}
                  className={iconButton}
                  disabled={update.isPending}
                  onClick={() =>
                    update.mutate(
                      { id: product.id, patch: { stock: product.stock - 1 } },
                      { onError: failed },
                    )
                  }
                >
                  <Minus className="size-5" />
                </button>
                <span className="w-8 text-center text-lg font-extrabold">{product.stock}</span>
                <button
                  type="button"
                  aria-label={"Ajouter 1 à " + product.name}
                  className={iconButton}
                  disabled={update.isPending}
                  onClick={() =>
                    update.mutate(
                      { id: product.id, patch: { stock: product.stock + 1 } },
                      { onError: failed },
                    )
                  }
                >
                  <Plus className="size-5" />
                </button>
                <button
                  type="button"
                  aria-label={"Supprimer " + product.name}
                  className={iconButton + " text-destructive"}
                  disabled={remove.isPending}
                  onClick={() => {
                    if (window.confirm("Supprimer « " + product.name + " » ?")) {
                      remove.mutate(product.id, { onError: failed });
                    }
                  }}
                >
                  <Trash2 className="size-5" />
                </button>
              </div>
            </Card>
          ))
        )}
      </LoadState>

      <form onSubmit={submit} className="space-y-3 rounded-2xl bg-secondary p-4">
        <h2 className="text-base font-bold">Ajouter un article</h2>
        <Field label="Nom de l'article" htmlFor="p-name">
          <Input id="p-name" className={fieldClass} value={name} onChange={(e) => setName(e.target.value)} required />
        </Field>
        <div className="grid grid-cols-3 gap-2">
          <Field label="Prix (FCFA)" htmlFor="p-price">
            <Input id="p-price" className={fieldClass} inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value)} />
          </Field>
          <Field label="En stock" htmlFor="p-stock">
            <Input id="p-stock" className={fieldClass} inputMode="numeric" value={stock} onChange={(e) => setStock(e.target.value)} />
          </Field>
          <Field label="Alerte sous" htmlFor="p-threshold">
            <Input id="p-threshold" className={fieldClass} inputMode="numeric" value={threshold} onChange={(e) => setThreshold(e.target.value)} />
          </Field>
        </div>
        <Button type="submit" size="touch" className="w-full" disabled={add.isPending}>
          Ajouter l'article
        </Button>
      </form>
    </>
  );
}
