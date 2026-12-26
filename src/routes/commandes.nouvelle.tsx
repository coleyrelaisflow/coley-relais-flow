import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { AppShell } from "@/components/AppShell";
import { Field, fieldClass, NativeSelect } from "@/components/bits";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useCreateOrder, useProducts, useRelays } from "@/lib/data";
import { formatFcfa, parseAmount, STATUS_LABELS, STATUSES } from "@/lib/domain";

const CAMEROON_CITIES = [
  "Yaoundé",
  "Douala",
  "Bafoussam",
  "Bamenda",
  "Garoua",
  "Maroua",
  "Ngaoundéré",
  "Bertoua",
  "Buea",
  "Ebolowa",
] as const;

export const Route = createFileRoute("/commandes/nouvelle")({
  head: () => ({
    meta: [
      { title: "Nouvelle commande — COLEY RELAIS FLOW" },
      { name: "description", content: "Enregistrez une commande en moins de 30 secondes." },
      { property: "og:title", content: "Nouvelle commande — COLEY RELAIS FLOW" },
      { property: "og:description", content: "Enregistrez une commande en moins de 30 secondes." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => (
    <AppShell title="Nouvelle commande" back>
      <NewOrderForm />
    </AppShell>
  ),
});

function NewOrderForm() {
  const navigate = useNavigate();
  const relays = useRelays();
  const products = useProducts();
  const createOrder = useCreateOrder();

  const [name, setName] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [city, setCity] = useState("");
  const [quarter, setQuarter] = useState("");
  const [landmark, setLandmark] = useState("");
  const [productId, setProductId] = useState("");
  const [item, setItem] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [amount, setAmount] = useState("");
  const [parcelPrice, setParcelPrice] = useState("0");
  const [fee, setFee] = useState("");
  const [relayId, setRelayId] = useState("");
  const [status, setStatus] = useState<string>("en_attente");

  const productList = products.data ?? [];
  const qty = Math.max(1, parseAmount(quantity));
  const orderTotal = parseAmount(amount) + parseAmount(fee);
  const collectorTotal = parseAmount(parcelPrice) + parseAmount(fee);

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
    if (name.trim() === "" || item.trim() === "") {
      toast.error("Indiquez le nom du client et l'article.");
      return;
    }

    const formattedZone = [
      city,
      quarter.trim(),
      landmark.trim() !== "" ? `Repère : ${landmark.trim()}` : "",
    ]
      .filter(Boolean)
      .join(" — ");

    createOrder.mutate(
      {
        customer_name: name.trim(),
        customer_whatsapp: whatsapp.trim(),
        zone: formattedZone,
        city,
        quarter: quarter.trim(),
        landmark: landmark.trim(),
        item: item.trim(),
        quantity: qty,
        total_amount: parseAmount(amount),
        parcel_price: parseAmount(parcelPrice),
        delivery_fee: parseAmount(fee),
        status,
        ...(productId !== "" ? { product_id: productId } : {}),
        ...(relayId !== "" ? { relay_id: relayId } : {}),
      },
      {
        onSuccess: (id) => {
          toast.success("Commande enregistrée");
          void navigate({ to: "/commandes/$id", params: { id } });
        },
        onError: () => toast.error("La commande n'a pas pu être enregistrée. Réessayez."),
      },
    );
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <Field label="Nom du client" htmlFor="name">
        <Input
          id="name"
          className={fieldClass}
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoComplete="off"
          autoFocus
          required
        />
      </Field>
      <Field label="Numéro WhatsApp" htmlFor="whatsapp">
        <Input
          id="whatsapp"
          className={fieldClass}
          type="tel"
          inputMode="tel"
          placeholder="6 77 12 34 56"
          value={whatsapp}
          onChange={(e) => setWhatsapp(e.target.value)}
          autoComplete="off"
        />
      </Field>
      <Field label="Ville" htmlFor="city">
        <NativeSelect id="city" value={city} onChange={(e) => setCity(e.target.value)}>
          <option value="">Choisir une ville</option>
          {CAMEROON_CITIES.map((cityName) => (
            <option key={cityName} value={cityName}>
              {cityName}
            </option>
          ))}
        </NativeSelect>
      </Field>
      <Field label="Quartier" htmlFor="quarter">
        <Input
          id="quarter"
          className={fieldClass}
          placeholder="Ex. Bastos, Akwa, Bonapriso"
          value={quarter}
          onChange={(e) => setQuarter(e.target.value)}
          autoComplete="off"
        />
      </Field>
      <Field label="Endroit précis / Repère" htmlFor="landmark">
        <Input
          id="landmark"
          className={fieldClass}
          placeholder="Ex. Carrefour, station, face pharmacie"
          value={landmark}
          onChange={(e) => setLandmark(e.target.value)}
          autoComplete="off"
        />
      </Field>

      {productList.length > 0 ? (
        <div className="grid grid-cols-[minmax(0,1fr)_5.5rem] gap-3">
          <Field label="Article du stock" htmlFor="product">
            <NativeSelect
              id="product"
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
          <Field label="Quantité" htmlFor="quantity">
            <Input
              id="quantity"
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
      ) : null}

      <Field label="Article" htmlFor="item">
        <Input
          id="item"
          className={fieldClass}
          value={item}
          onChange={(e) => setItem(e.target.value)}
          autoComplete="off"
          required
        />
      </Field>

      <div className="grid grid-cols-2 gap-3">
        <Field label="Montant (FCFA)" htmlFor="amount">
          <Input
            id="amount"
            className={fieldClass}
            inputMode="numeric"
            placeholder="0"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
        </Field>
        <Field label="Frais de livraison" htmlFor="fee">
          <Input
            id="fee"
            className={fieldClass}
            inputMode="numeric"
            placeholder="0"
            value={fee}
            onChange={(e) => setFee(e.target.value)}
          />
        </Field>
      </div>

      <Field
        label="Prix du colis à encaisser (FCFA)"
        htmlFor="parcelPrice"
        hint="Laissez 0 si la commande est déjà payée."
      >
        <Input
          id="parcelPrice"
          className={fieldClass}
          inputMode="numeric"
          placeholder="0"
          value={parcelPrice}
          onChange={(e) => setParcelPrice(e.target.value)}
        />
      </Field>

      <Field
        label="Livreur ou point relais"
        htmlFor="relay"
        {...((relays.data ?? []).length === 0
          ? { hint: "Ajoutez vos livreurs et points relais dans les réglages (en haut à droite)." }
          : {})}
      >
        <NativeSelect id="relay" value={relayId} onChange={(e) => setRelayId(e.target.value)}>
          <option value="">Pas encore choisi</option>
          {(relays.data ?? []).map((relay) => (
            <option key={relay.id} value={relay.id}>
              {relay.name} — {relay.kind === "point_relais" ? "Point relais" : "Livreur"}
            </option>
          ))}
        </NativeSelect>
      </Field>

      <Field label="Statut" htmlFor="status">
        <NativeSelect id="status" value={status} onChange={(e) => setStatus(e.target.value)}>
          {STATUSES.filter((s) => s !== "livree").map((s) => (
            <option key={s} value={s}>
              {STATUS_LABELS[s]}
            </option>
          ))}
        </NativeSelect>
      </Field>

      <div className="rounded-2xl bg-secondary px-4 py-3 space-y-1">
        <p className="text-sm text-muted-foreground">Total à récupérer par le livreur</p>
        <p className="text-2xl font-extrabold">{formatFcfa(collectorTotal)}</p>
        <p className="text-xs text-muted-foreground">
          Colis ({formatFcfa(parseAmount(parcelPrice))}) + Livraison ({formatFcfa(parseAmount(fee))})
        </p>
        {parseAmount(amount) > 0 ? (
          <p className="text-xs text-muted-foreground pt-1">
            Total commande : {formatFcfa(orderTotal)}
          </p>
        ) : null}
      </div>

      <Button type="submit" size="touch" className="w-full" disabled={createOrder.isPending}>
        {createOrder.isPending ? "Enregistrement…" : "Enregistrer la commande"}
      </Button>
    </form>
  );
}
