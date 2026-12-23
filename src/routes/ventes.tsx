import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronRight, Plus } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { AppShell } from "@/components/AppShell";
import { Card, Empty, fieldClass, Field, LoadState, NativeSelect } from "@/components/bits";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useCreateOrder, useDaySales, useProducts, useRelays, today } from "@/lib/data";
import {
  amountDue,
  formatFcfa,
  isPaymentMethod,
  isPickupMethod,
  parseAmount,
  PAYMENT_BADGE_STYLES,
  PAYMENT_LABELS,
  PICKUP_LABELS,
  PICKUP_METHODS,
  type PaymentMethod,
  type PickupMethod,
} from "@/lib/domain";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/ventes")({
  head: () => ({
    meta: [
      { title: "Ventes — COLEY RELAIS FLOW" },
      { name: "description", content: "Enregistrez une vente et suivez la caisse du jour." },
      { property: "og:title", content: "Ventes — COLEY RELAIS FLOW" },
      { property: "og:description", content: "Enregistrez une vente et suivez la caisse du jour." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => (
    <AppShell title="Ventes">
      <SalesScreen />
    </AppShell>
  ),
});

function SalesScreen() {
  const day = today();
  const sales = useDaySales(day);
  const list = sales.data ?? [];

  return (
    <>
      <SaleForm />
      <section className="space-y-2" aria-label="Historique du jour">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold">Historique du jour</h2>
          <span className="text-sm text-muted-foreground">{list.length} vente{list.length > 1 ? "s" : ""}</span>
        </div>
        <LoadState
          isPending={sales.isPending}
          isError={sales.isError}
          onRetry={() => void sales.refetch()}
        >
          {list.length === 0 ? (
            <Empty
              title="Aucune vente aujourd'hui"
              text="Les ventes enregistrées ci-dessus apparaissent ici, avec leur mode de paiement."
            />
          ) : (
            <div className="space-y-3">
              {list.map((sale) => (
                <SaleRow key={sale.id} sale={sale} />
              ))}
            </div>
          )}
        </LoadState>
      </section>
    </>
  );
}

function SaleRow({ sale }: { sale: { id: string; customer_name: string; item: string; quantity: number; total_amount: number; delivery_fee: number; payment_method: string | null; pickup: string; delivery_address: string; credit_settled: boolean } }) {
  const method = sale.payment_method !== null && isPaymentMethod(sale.payment_method) ? sale.payment_method : "especes";
  const pickup = isPickupMethod(sale.pickup) ? sale.pickup : "boutique";
  const time = new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit" }).format(
    new Date(sale.created_at ?? new Date().toISOString()),
  );
  return (
    <Card className="space-y-2">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-base font-bold">{sale.customer_name}</p>
          <p className="truncate text-sm text-muted-foreground">
            {sale.quantity} × {sale.item}
          </p>
        </div>
        <p className="shrink-0 text-lg font-extrabold">{formatFcfa(amountDue(sale))}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <PaymentBadge method={method} settled={sale.credit_settled} />
        <span className="inline-flex items-center rounded-full bg-muted px-2.5 py-1 text-xs font-semibold text-muted-foreground">
          {PICKUP_LABELS[pickup]}
          {pickup === "livraison" && sale.delivery_address !== "" ? ` · ${sale.delivery_address}` : ""}
        </span>
        <span className="ml-auto text-xs text-muted-foreground">{time}</span>
      </div>
    </Card>
  );
}

export function PaymentBadge({ method, settled }: { method: PaymentMethod; settled?: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-xs font-semibold",
        PAYMENT_BADGE_STYLES[method],
      )}
    >
      {PAYMENT_LABELS[method]}
      {method === "credit" && settled ? " · Réglée" : ""}
    </span>
  );
}

function SaleForm() {
  const products = useProducts();
  const createOrder = useCreateOrder();

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [productId, setProductId] = useState("");
  const [item, setItem] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [amount, setAmount] = useState("");
  const [pickup, setPickup] = useState<PickupMethod>("boutique");
  const [relayId, setRelayId] = useState("");
  const [address, setAddress] = useState("");
  const [method, setMethod] = useState<PaymentMethod>("especes");

  const productList = products.data ?? [];
  const qty = Math.max(1, parseAmount(quantity));

  const pickProduct = (id: string, nextQty: number) => {
    setProductId(id);
    const product = productList.find((p) => p.id === id);
    if (product) {
      setItem(product.name);
      setAmount(String(product.price * nextQty));
    }
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (item.trim() === "") {
      toast.error("Indiquez l'article vendu.");
      return;
    }
    if (method === "credit" && (name.trim() === "" || phone.trim() === "")) {
      toast.error("Pour une vente à crédit, le nom et le téléphone du client sont obligatoires.");
      return;
    }
    if (pickup === "livraison" && address.trim() === "") {
      toast.error("Indiquez l'adresse de livraison.");
      return;
    }
    createOrder.mutate(
      {
        customer_name: name.trim() === "" ? "Client comptoir" : name.trim(),
        customer_whatsapp: phone.trim(),
        item: item.trim(),
        quantity: qty,
        total_amount: parseAmount(amount),
        delivery_fee: 0,
        sale_type: pickup === "boutique" ? "magasin" : "livraison",
        pickup,
        delivery_address: pickup === "livraison" ? address.trim() : "",
        status: "livree",
        delivered_at: new Date().toISOString(),
        payment_method: method,
        ...(method === "credit" ? {} : { amount_collected: parseAmount(amount) }),
        ...(pickup === "point_relais" && relayId !== "" ? { relay_id: relayId } : {}),
        ...(productId !== "" ? { product_id: productId } : {}),
      },
      {
        onSuccess: () => {
          toast.success("Vente enregistrée");
          setName("");
          setPhone("");
          setProductId("");
          setItem("");
          setQuantity("1");
          setAmount("");
          setAddress("");
          setMethod("especes");
        },
        onError: () => toast.error("La vente n'a pas pu être enregistrée. Réessayez."),
      },
    );
  };

  return (
    <form onSubmit={submit} className="space-y-4" aria-label="Nouvelle vente">
      <div className="grid grid-cols-2 gap-3">
        <Field label="Nom du client" htmlFor="sale-name">
          <Input
            id="sale-name"
            className={fieldClass}
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoComplete="off"
            placeholder="Comptoir"
          />
        </Field>
        <Field label="Téléphone" htmlFor="sale-phone">
          <Input
            id="sale-phone"
            className={fieldClass}
            type="tel"
            inputMode="tel"
            placeholder="6 77 12 34 56"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            autoComplete="off"
          />
        </Field>
      </div>

      {productList.length > 0 ? (
        <div className="grid grid-cols-[minmax(0,1fr)_5.5rem] gap-3">
          <Field label="Article du stock" htmlFor="sale-product">
            <NativeSelect
              id="sale-product"
              value={productId}
              onChange={(e) => pickProduct(e.target.value, qty)}
            >
              <option value="">Autre article</option>
              {productList.map((product) => (
                <option key={product.id} value={product.id}>
                  {product.name} (reste {product.stock})
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field label="Quantité" htmlFor="sale-quantity">
            <Input
              id="sale-quantity"
              className={fieldClass}
              inputMode="numeric"
              value={quantity}
              onChange={(e) => {
                setQuantity(e.target.value);
                if (productId !== "") pickProduct(productId, Math.max(1, parseAmount(e.target.value)));
              }}
            />
          </Field>
        </div>
      ) : (
        <Field label="Quantité" htmlFor="sale-quantity-solo">
          <Input
            id="sale-quantity-solo"
            className={fieldClass}
            inputMode="numeric"
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
          />
        </Field>
      )}

      <Field label="Article" htmlFor="sale-item">
        <Input
          id="sale-item"
          className={fieldClass}
          value={item}
          onChange={(e) => setItem(e.target.value)}
          autoComplete="off"
          required
          placeholder="Casque Bluetooth"
        />
      </Field>

      <Field label="Total (FCFA)" htmlFor="sale-amount">
        <Input
          id="sale-amount"
          className={fieldClass}
          inputMode="numeric"
          placeholder="0"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
        />
      </Field>

      <Field label="Retrait" htmlFor="sale-pickup">
        <div className="grid grid-cols-3 gap-2">
          {PICKUP_METHODS.map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setPickup(value)}
              aria-pressed={pickup === value}
              className={cn(
                "h-12 rounded-xl border border-input bg-card text-sm font-semibold transition-colors",
                pickup === value && "border-primary bg-primary text-primary-foreground",
              )}
            >
              {PICKUP_LABELS[value]}
            </button>
          ))}
        </div>
      </Field>

      {pickup === "point_relais" ? (
        <Field label="Point relais" htmlFor="sale-relay">
          <RelaySelect id="sale-relay" value={relayId} onChange={setRelayId} />
        </Field>
      ) : null}
      {pickup === "livraison" ? (
        <Field label="Adresse de livraison" htmlFor="sale-address">
          <Input
            id="sale-address"
            className={fieldClass}
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            autoComplete="off"
            placeholder="Quartier, rue, repère"
          />
        </Field>
      ) : null}

      <Field label="Paiement" htmlFor="sale-method">
        <div className="grid grid-cols-2 gap-2">
          {(Object.keys(PAYMENT_LABELS) as PaymentMethod[]).map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setMethod(value)}
              aria-pressed={method === value}
              className={cn(
                "h-12 rounded-xl border border-input bg-card text-sm font-semibold transition-colors",
                method === value && "border-primary bg-primary text-primary-foreground",
              )}
            >
              {PAYMENT_LABELS[value]}
            </button>
          ))}
        </div>
      </Field>
      {method === "credit" ? (
        <p className="rounded-xl bg-destructive/10 px-4 py-3 text-sm font-medium text-destructive">
          Vente à crédit : le nom et le téléphone du client sont obligatoires. Elle apparaît en
          rouge dans l'historique et dans « Dettes Clients ».
        </p>
      ) : null}

      <div className="rounded-2xl bg-secondary px-4 py-3">
        <p className="text-sm text-muted-foreground">Total de la vente</p>
        <p className="text-2xl font-extrabold">{formatFcfa(parseAmount(amount))}</p>
      </div>

      <Button type="submit" size="touch" className="w-full" disabled={createOrder.isPending}>
        {createOrder.isPending ? "Enregistrement…" : "Enregistrer la vente"}
      </Button>
    </form>
  );
}

function RelaySelect({
  id,
  value,
  onChange,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const relays = useRelays();
  const options = (relays.data ?? []).filter((relay) => relay.kind === "point_relais");
  return (
    <>
      <NativeSelect id={id} value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">Pas encore choisi</option>
        {options.map((relay) => (
          <option key={relay.id} value={relay.id}>
            {relay.name}
          </option>
        ))}
      </NativeSelect>
      {options.length === 0 ? (
        <Link to="/reglages" className="mt-1 flex items-center gap-1 text-xs font-semibold text-primary">
          Ajouter un point relais <ChevronRight className="size-3" />
        </Link>
      ) : null}
    </>
  );
}
