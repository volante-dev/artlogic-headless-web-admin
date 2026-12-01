"use client";
import { useEffect, useRef, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { usePublicationFeedback } from "../PublicationFeedback";
import { LocalizedTextControl } from "../presentation/LocalizedField";
import { AssetPicker } from "../presentation/AssetPicker";
import {
  masterpiecesRequest as request,
  masterpieceErrorMessage,
} from "../../lib/masterpieces/client";
import {
  fieldLabels,
  fieldLimits,
  copyLabels,
  tag,
  type Workspace,
  type Item,
  type Document,
  type Configuration,
  type Comparison,
} from "../../lib/masterpieces/types";
const seeds: Record<string, Configuration["draft"]["translations"][string]> = {
  fr: {
    title: "Masterpieces",
    navLabel: "Masterpieces",
    heading: "L’objet passe. La présence reste.",
    introduction:
      "Une sélection de rencontres qui ont marqué le regard de la galerie.",
    exploreLabel: "Remonter le temps",
    yearIndexLabel: "Passages à la galerie",
    undatedLabel: "Sans année renseignée",
    viewLabel: "Voir l’œuvre",
    similarLabel: "Rechercher un objet similaire",
    similarSubject: "Recherche d’un objet similaire : {title}",
    similarMessage:
      "Bonjour,\n\nJ’ai découvert « {title} » dans votre sélection Masterpieces : {url}\nJe recherche un objet similaire et souhaiterais être prévenu si vous en proposez un à la galerie.\n\nMerci de me contacter pour en discuter.",
  },
  en: {
    title: "Masterpieces",
    navLabel: "Masterpieces",
    heading: "The object passes. Its presence remains.",
    introduction:
      "A selection of encounters that have shaped the gallery’s eye.",
    exploreLabel: "Explore the timeline",
    yearIndexLabel: "Years at the gallery",
    undatedLabel: "Year not recorded",
    viewLabel: "View the artwork",
    similarLabel: "Find a similar object",
    similarSubject: "Looking for a similar object: {title}",
    similarMessage:
      "Hello,\n\nI discovered “{title}” in your Masterpieces selection: {url}\nI am looking for a similar object and would like to hear from you if one becomes available at the gallery.\n\nPlease contact me to discuss.",
  },
};
function Thumbnail({ id }: { id: string }) {
  const [source, setSource] = useState<string | null>(null);
  useEffect(() => {
    const c = new AbortController();
    void request<{ url: string }>("media/" + id, { signal: c.signal })
      .then((r) => {
        if (!c.signal.aborted) setSource(r.url);
      })
      .catch(() => {});
    return () => c.abort();
  }, [id]);
  return source ? (
    <Box
      component="img"
      src={source}
      alt=""
      loading="lazy"
      sx={{
        width: 80,
        height: 96,
        objectFit: "contain",
        bgcolor: "background.default",
      }}
    />
  ) : (
    <Box aria-hidden sx={{ width: 80, height: 96, bgcolor: "action.hover" }} />
  );
}
type Source = {
  id: string;
  title: string | null;
  sourceId: string;
  media: { id: string; width: number; height: number; alt: string | null }[];
};
export function MasterpiecesManager({
  csrfCookie,
  locales,
  defaultLocale,
}: {
  csrfCookie: string;
  locales: readonly { code: string; label: string }[];
  defaultLocale: string;
}) {
  const feedback = usePublicationFeedback(),
    [workspace, setWorkspace] = useState<Workspace | null>(null),
    [selected, setSelected] = useState<Item | null>(null),
    [draft, setDraft] = useState<Document | null>(null),
    [configuration, setConfiguration] = useState<Configuration["draft"] | null>(
      null,
    ),
    [locale, setLocale] = useState(defaultLocale),
    [error, setError] = useState<string | null>(null),
    [unavailable, setUnavailable] = useState(false),
    [sourceDialog, setSourceDialog] = useState(false),
    [sourceMode, setSourceMode] = useState<"create" | "link" | "photos">(
      "create",
    ),
    [query, setQuery] = useState(""),
    [sources, setSources] = useState<Source[]>([]),
    [source, setSource] = useState<Source | null>(null),
    [photos, setPhotos] = useState<string[]>([]),
    [comparison, setComparison] = useState<Comparison | null>(null),
    [choices, setChoices] = useState<Record<string, boolean>>({}),
    [empty, setEmpty] = useState<Record<string, boolean>>({}),
    [preview, setPreview] = useState<{
      title: string | null;
      artist: string | null;
      description: string | null;
      media: { id: string }[];
    } | null>(null),
    [deleting, setDeleting] = useState(false),
    [reload, setReload] = useState(0),
    drag = useRef<string | null>(null);
  const busy = feedback.publishing,
    dirty =
      !!selected &&
      !!draft &&
      JSON.stringify(selected.draft) !== JSON.stringify(draft);
  useEffect(() => {
    const c = new AbortController();
    void request<{ supported: boolean }>("capabilities", { signal: c.signal })
      .then(async (cap) => {
        if (!cap.supported) {
          setUnavailable(true);
          return;
        }
        const data = await request<Workspace>("", { signal: c.signal });
        if (c.signal.aborted) return;
        setWorkspace(data);
        setConfiguration(
          data.configuration.revision === "0"
            ? {
                ...data.configuration.draft,
                translations: Object.fromEntries(
                  locales
                    .filter((l) => seeds[l.code])
                    .map((l) => [l.code, seeds[l.code]!]),
                ),
              }
            : data.configuration.draft,
        );
        setUnavailable(false);
        setError(null);
      })
      .catch((e) => {
        if (!c.signal.aborted) setError(masterpieceErrorMessage(e));
      });
    return () => c.abort();
  }, [reload, locales]);
  useEffect(() => {
    if (!sourceDialog) return;
    const c = new AbortController(),
      timer = setTimeout(() => {
        void fetch(
          "/api/artworks?" + new URLSearchParams({ q: query, limit: "24" }),
          { signal: c.signal, cache: "no-store" },
        )
          .then(async (response) => {
            if (!response.ok) throw Error();
            return response.json();
          })
          .then((data) => {
            if (!c.signal.aborted) setSources(data.items ?? []);
          })
          .catch(() => {
            if (!c.signal.aborted)
              setError("La recherche catalogue est indisponible.");
          });
      }, 250);
    return () => {
      clearTimeout(timer);
      c.abort();
    };
  }, [query, sourceDialog]);
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  function commit(item: Item) {
    setSelected(item);
    setDraft(item.draft);
    setWorkspace((w) =>
      w
        ? {
            ...w,
            items: [
              ...w.items.filter((i) => i.id !== item.id),
              ...(!item.deletedAt ? [item] : []),
            ],
          }
        : w,
    );
  }
  async function run(
    action: () => Promise<void>,
    pending = "Enregistrement en cours",
    message = "Modification enregistrée en brouillon.",
  ) {
    await feedback.run(
      async () => {
        await action();
        setError(null);
        return { message };
      },
      {
        pending,
        errorMessage: (e) => {
          const message = masterpieceErrorMessage(e);
          setError(message);
          return message;
        },
      },
    );
  }
  function select(item: Item) {
    if (
      dirty &&
      !window.confirm(
        "Les modifications non enregistrées de cette fiche seront perdues. Continuer ?",
      )
    )
      return;
    void run(
      async () => commit(await request<Item>(item.id)),
      "Lecture de la fiche",
      "Fiche chargée.",
    );
  }
  function patch(next: Partial<Document>) {
    setDraft((d) => (d ? { ...d, ...next } : d));
  }
  async function save() {
    if (!selected || !draft) return;
    await run(async () =>
      commit(
        await request<Item>(selected.id, {
          method: "PUT",
          body: draft,
          tag: tag(selected),
          csrfCookie,
        }),
      ),
    );
  }
  async function transition(action: "publish" | "unpublish" | "delete") {
    if (!selected) return;
    await run(
      async () => {
        const next = await request<Item>(
          selected.id + (action === "delete" ? "" : "/" + action),
          {
            method: action === "delete" ? "DELETE" : "POST",
            body: action === "delete" ? { confirmId: selected.id } : undefined,
            tag: tag(selected),
            csrfCookie,
          },
        );
        commit(next);
        if (action === "delete") {
          setSelected(null);
          setDraft(null);
          setDeleting(false);
        }
      },
      action === "publish"
        ? "Publication en cours"
        : action === "delete"
          ? "Suppression en cours"
          : "Dépublication en cours",
      action === "publish"
        ? "Publication confirmée."
        : action === "delete"
          ? "Fiche supprimée de Masterpieces. Le catalogue et les fichiers sources sont conservés."
          : "Dépublication confirmée.",
    );
  }
  function openSource(mode: "create" | "link" | "photos") {
    setSourceMode(mode);
    setSource(null);
    setPhotos([]);
    setQuery(
      mode === "photos"
        ? (selected?.draft.translations[defaultLocale]?.title ?? "")
        : "",
    );
    setSourceDialog(true);
  }
  async function confirmSource() {
    if (!source) return;
    await run(
      async () => {
        if (sourceMode === "create")
          commit(
            await request<Item>("", {
              method: "POST",
              body: { sourceArtworkId: source.id, mediaIds: photos },
              csrfCookie,
            }),
          );
        else if (selected && sourceMode === "link")
          commit(
            await request<Item>(selected.id + "/source", {
              method: "POST",
              body: { sourceArtworkId: source.id },
              tag: tag(selected),
              csrfCookie,
            }),
          );
        else if (selected && draft) {
          const result = await request<{ items: { id: string }[] }>(
            selected.id + "/media",
            {
              method: "POST",
              body: { kind: "artwork", ids: photos },
              tag: tag(selected),
              csrfCookie,
            },
          );
          patch({
            media: [
              ...draft.media,
              ...result.items.map((m) => ({ id: m.id, alt: {} })),
            ],
          });
        }
        setSourceDialog(false);
      },
      "Préparation de la fiche et des photos",
      sourceMode === "photos"
        ? "Photos ajoutées à la saisie. Enregistrez pour conserver leur sélection."
        : "Fiche patrimoniale préparée, sans publication.",
    );
  }
  async function addAsset(assetId: string) {
    if (!selected || !draft) return;
    await run(
      async () => {
        const result = await request<{ items: { id: string }[] }>(
          selected.id + "/media",
          {
            method: "POST",
            body: { kind: "presentation", ids: [assetId] },
            tag: tag(selected),
            csrfCookie,
          },
        );
        patch({
          media: [
            ...draft.media,
            ...result.items.map((m) => ({ id: m.id, alt: {} })),
          ],
        });
      },
      "Copie de la photographie",
      "Photographie ajoutée à la saisie. Enregistrez la fiche pour conserver la sélection.",
    );
  }
  async function reorder(from: string, to: string) {
    if (!workspace || from === to || dirty) return;
    const row = workspace.items.find((i) => i.id === from),
      target = workspace.items.find((i) => i.id === to);
    if (!row || !target || row.draft.passageYear !== target.draft.passageYear) {
      setError(
        "Un déplacement ne change pas l’année. Modifiez l’année dans la fiche.",
      );
      return;
    }
    const group = workspace.items
        .filter((i) => i.draft.passageYear === row.draft.passageYear)
        .sort(
          (a, b) =>
            a.draft.position - b.draft.position || a.id.localeCompare(b.id),
        ),
      ids = group.map((i) => i.id),
      at = ids.indexOf(to);
    ids.splice(ids.indexOf(from), 1);
    ids.splice(at, 0, from);
    await run(
      async () => {
        const result = await request<{ items: Item[] }>("order", {
          method: "POST",
          body: {
            ids,
            revisions: Object.fromEntries(group.map((i) => [i.id, tag(i)])),
          },
          csrfCookie,
        });
        setWorkspace((w) =>
          w
            ? {
                ...w,
                items: [
                  ...w.items.filter((i) => !ids.includes(i.id)),
                  ...result.items,
                ],
              }
            : w,
        );
        const updated = result.items.find((i) => i.id === selected?.id);
        if (updated) {
          setSelected(updated);
          setDraft(updated.draft);
        }
      },
      "Enregistrement de l’ordre",
      "Ordre enregistré en brouillon. Publiez les fiches modifiées pour l’appliquer au site.",
    );
  }
  async function configure(publish = false) {
    if (!workspace || !configuration) return;
    await run(
      async () => {
        const result = await request<Configuration>(
          "configuration" + (publish ? "/publish" : ""),
          {
            method: publish ? "POST" : "PUT",
            body: configuration,
            tag: tag({
              id: "configuration",
              revision: workspace.configuration.revision,
            }),
            csrfCookie,
          },
        );
        setWorkspace((w) => (w ? { ...w, configuration: result } : w));
        setConfiguration(result.draft);
      },
      publish
        ? "Publication de la rubrique en cours"
        : "Enregistrement de la rubrique",
      publish
        ? "Rubrique et lien de navigation publiés."
        : "Rubrique enregistrée en brouillon.",
    );
  }
  if (unavailable)
    return (
      <Alert severity="info">
        Le module Masterpieces n’est pas encore disponible sur cette API. Les
        autres rubriques restent utilisables.
      </Alert>
    );
  if (!workspace || !configuration)
    return (
      <Stack>
        <Typography role="status">Chargement de Masterpieces…</Typography>
        {error && <Alert severity="error">{error}</Alert>}
        <Button onClick={() => setReload((n) => n + 1)}>Réessayer</Button>
      </Stack>
    );
  const items = [...workspace.items].sort(
      (a, b) =>
        (b.draft.passageYear ?? -1) - (a.draft.passageYear ?? -1) ||
        a.draft.position - b.draft.position ||
        a.id.localeCompare(b.id),
    ),
    selectedTitle =
      draft?.translations[defaultLocale]?.title || "Fiche sans titre";
  return (
    <Stack spacing={3}>
      {error && (
        <Alert severity="error" sx={{ whiteSpace: "pre-line" }}>
          {error}
        </Alert>
      )}
      <Typography>
        Une fiche Masterpieces est indépendante du catalogue. Les ventes et les
        synchronisations ordinaires ne la modifient pas.
      </Typography>
      <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap" }}>
        <Button
          variant="contained"
          disabled={busy}
          onClick={() =>
            void run(
              async () =>
                commit(
                  await request<Item>("", {
                    method: "POST",
                    body: {},
                    csrfCookie,
                  }),
                ),
              "Création en cours",
              "Fiche manuelle créée en brouillon.",
            )
          }
        >
          Créer une Masterpiece
        </Button>
        <Button disabled={busy} onClick={() => openSource("create")}>
          Ajouter depuis le catalogue
        </Button>
      </Stack>
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", lg: "320px minmax(0,1fr)" },
          gap: 3,
        }}
      >
        <Stack
          spacing={1}
          component="section"
          aria-label="Sélection patrimoniale"
        >
          {items.map((item, index) => {
            const group = items.filter(
                (i) => i.draft.passageYear === item.draft.passageYear,
              ),
              at = group.findIndex((i) => i.id === item.id),
              modified =
                JSON.stringify(item.draft) !== JSON.stringify(item.published);
            return (
              <Paper
                key={item.id}
                variant="outlined"
                draggable={!busy && !dirty}
                onDragStart={() => {
                  drag.current = item.id;
                }}
                onDragEnd={() => {
                  drag.current = null;
                }}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  if (drag.current) void reorder(drag.current, item.id);
                  drag.current = null;
                }}
                sx={{
                  p: 1,
                  borderColor:
                    selected?.id === item.id ? "primary.main" : undefined,
                }}
              >
                {(index === 0 ||
                  items[index - 1]!.draft.passageYear !==
                    item.draft.passageYear) && (
                  <Typography component="h2" variant="h6">
                    {item.draft.passageYear ?? "Sans année renseignée"}
                  </Typography>
                )}
                <Stack direction="row" spacing={1}>
                  {item.draft.media[0] && (
                    <Thumbnail id={item.draft.media[0].id} />
                  )}
                  <Box sx={{ minWidth: 0 }}>
                    <Button
                      disabled={busy}
                      onClick={() => select(item)}
                      sx={{ textAlign: "left" }}
                    >
                      {item.draft.translations[defaultLocale]?.title ||
                        "Fiche sans titre"}
                    </Button>
                    <Typography variant="caption" sx={{ display: "block" }}>
                      {item.sourceKind ?? "Manuelle"} ·{" "}
                      {item.published ? "Publiée" : "Brouillon"}
                    </Typography>
                    {modified && (
                      <Chip size="small" label="Modifications non publiées" />
                    )}
                  </Box>
                </Stack>
                <Stack direction="row">
                  <Button
                    size="small"
                    disabled={busy || dirty || at === 0}
                    onClick={() => void reorder(item.id, group[at - 1]!.id)}
                  >
                    Monter
                  </Button>
                  <Button
                    size="small"
                    disabled={busy || dirty || at === group.length - 1}
                    onClick={() => void reorder(item.id, group[at + 1]!.id)}
                  >
                    Descendre
                  </Button>
                </Stack>
              </Paper>
            );
          })}
          {!items.length && <Typography>La sélection est vide.</Typography>}
        </Stack>
        <Box>
          {selected && draft ? (
            <Paper variant="outlined" sx={{ p: { xs: 2, md: 3 } }}>
              <Stack spacing={2}>
                <Typography variant="h5" component="h2">
                  {selectedTitle}
                </Typography>
                <Typography variant="caption">
                  Adresse stable : /masterpieces/{selected.slug}
                </Typography>
                <Stack
                  direction="row"
                  spacing={1}
                  useFlexGap
                  sx={{ flexWrap: "wrap" }}
                >
                  <Button
                    variant="contained"
                    disabled={busy || !dirty}
                    onClick={() => void save()}
                  >
                    Enregistrer le brouillon
                  </Button>
                  <Button
                    disabled={busy || dirty}
                    onClick={() => void transition("publish")}
                  >
                    Publier
                  </Button>
                  {selected.published && (
                    <Button
                      disabled={busy || dirty}
                      onClick={() => void transition("unpublish")}
                    >
                      Dépublier
                    </Button>
                  )}
                  <Button
                    disabled={busy || dirty}
                    onClick={() =>
                      void run(
                        async () =>
                          setPreview(
                            await request(
                              selected.id +
                                "/preview?" +
                                new URLSearchParams({ locale }),
                            ),
                          ),
                        "Préparation de l’aperçu",
                        "Aperçu du brouillon prêt.",
                      )
                    }
                  >
                    Prévisualiser
                  </Button>
                  <Button
                    color="error"
                    disabled={busy}
                    onClick={() => setDeleting(true)}
                  >
                    Supprimer
                  </Button>
                </Stack>
                {dirty && (
                  <Alert severity="info">
                    La saisie doit être enregistrée avant une publication ou une
                    prévisualisation.
                  </Alert>
                )}
                <TextField
                  select
                  label="Langue"
                  value={locale}
                  onChange={(e) => setLocale(e.target.value)}
                >
                  {locales.map((l) => (
                    <MenuItem key={l.code} value={l.code}>
                      {l.label}
                    </MenuItem>
                  ))}
                </TextField>
                <TextField
                  label="Année de passage à la galerie"
                  type="number"
                  value={draft.passageYear ?? ""}
                  onChange={(e) =>
                    patch({
                      passageYear: e.target.value
                        ? Number(e.target.value)
                        : null,
                    })
                  }
                  helperText="Facultative, distincte de la datation de l’objet. La publication applique le changement à la chronologie."
                  slotProps={{ htmlInput: { min: 1000, max: 9999 } }}
                />
                {Object.entries(fieldLimits).map(([field, max]) => (
                  <LocalizedTextControl
                    key={field}
                    label={fieldLabels[field as keyof typeof fieldLabels]}
                    required={field === "title" && locale === defaultLocale}
                    value={
                      draft.translations[locale]?.[
                        field as keyof typeof fieldLimits
                      ] ?? ""
                    }
                    maxLength={max}
                    multiline={max >= 1000}
                    minRows={max >= 20000 ? 4 : undefined}
                    onChange={(text) =>
                      patch({
                        translations: {
                          ...draft.translations,
                          [locale]: {
                            ...draft.translations[locale],
                            [field]: text,
                          },
                        },
                      })
                    }
                  />
                ))}
                <Typography component="h3" variant="h6">
                  Photographies
                </Typography>
                <Typography variant="body2">
                  La première photo est la couverture. Les fichiers sont copiés
                  pour préserver le patrimoine après un retrait de la source.
                </Typography>
                <AssetPicker
                  kind="image"
                  label="Photographie"
                  csrfCookie={csrfCookie}
                  onChange={(asset) => {
                    if (asset) void addAsset(asset.id);
                  }}
                />
                {draft.media.map((photo, index) => (
                  <Paper key={photo.id} variant="outlined" sx={{ p: 2 }}>
                    <Stack spacing={1}>
                      <Stack direction="row" spacing={2}>
                        <Thumbnail id={photo.id} />
                        <Stack>
                          <Typography>
                            {index === 0
                              ? "Couverture"
                              : "Photographie " + (index + 1)}
                          </Typography>
                          <Stack direction="row">
                            <Button
                              disabled={busy || index === 0}
                              onClick={() => {
                                const media = [...draft.media];
                                [media[index - 1], media[index]] = [
                                  media[index]!,
                                  media[index - 1]!,
                                ];
                                patch({ media });
                              }}
                            >
                              Monter
                            </Button>
                            <Button
                              disabled={
                                busy || index === draft.media.length - 1
                              }
                              onClick={() => {
                                const media = [...draft.media];
                                [media[index], media[index + 1]] = [
                                  media[index + 1]!,
                                  media[index]!,
                                ];
                                patch({ media });
                              }}
                            >
                              Descendre
                            </Button>
                            <Button
                              disabled={busy}
                              onClick={() =>
                                patch({
                                  media: draft.media.filter(
                                    (p) => p.id !== photo.id,
                                  ),
                                })
                              }
                            >
                              Retirer
                            </Button>
                          </Stack>
                        </Stack>
                      </Stack>
                      <LocalizedTextControl
                        label={"Texte alternatif (" + locale + ")"}
                        maxLength={500}
                        value={photo.alt[locale] ?? ""}
                        onChange={(value) =>
                          patch({
                            media: draft.media.map((p) =>
                              p.id === photo.id
                                ? { ...p, alt: { ...p.alt, [locale]: value } }
                                : p,
                            ),
                          })
                        }
                      />
                      {index === 0 && (
                        <Stack direction="row" spacing={1}>
                          {(["x", "y"] as const).map((axis) => (
                            <TextField
                              key={axis}
                              label={
                                "Point de présentation " + axis.toUpperCase()
                              }
                              type="number"
                              value={photo.focus?.[axis] ?? 0.5}
                              slotProps={{
                                htmlInput: { min: 0, max: 1, step: 0.05 },
                              }}
                              onChange={(e) =>
                                patch({
                                  media: draft.media.map((p) =>
                                    p.id === photo.id
                                      ? {
                                          ...p,
                                          focus: {
                                            x: p.focus?.x ?? 0.5,
                                            y: p.focus?.y ?? 0.5,
                                            [axis]: Number(e.target.value),
                                          },
                                        }
                                      : p,
                                  ),
                                })
                              }
                            />
                          ))}
                        </Stack>
                      )}
                    </Stack>
                  </Paper>
                ))}
                <Stack direction="row" spacing={1}>
                  {selected.sourceArtworkId ? (
                    <>
                      <Button
                        disabled={busy || dirty}
                        onClick={() =>
                          void run(
                            async () => {
                              setComparison(
                                await request<Comparison>(
                                  selected.id + "/comparison",
                                ),
                              );
                              setChoices({});
                              setEmpty({});
                            },
                            "Lecture de la source",
                            "Comparaison prête. Aucun champ remplacé.",
                          )
                        }
                      >
                        {selected.sourceKind === "artlogic"
                          ? "Resynchroniser depuis Artlogic"
                          : "Reprendre depuis le catalogue"}
                      </Button>
                      <Button
                        disabled={busy || dirty}
                        onClick={() => openSource("photos")}
                      >
                        Choisir d’autres photos de la source
                      </Button>
                    </>
                  ) : (
                    <Button
                      disabled={busy || dirty}
                      onClick={() => openSource("link")}
                    >
                      Rattacher une source
                    </Button>
                  )}
                </Stack>
              </Stack>
            </Paper>
          ) : (
            <Alert severity="info">
              Choisissez une fiche ou créez une entrée pour préparer votre
              sélection.
            </Alert>
          )}
        </Box>
      </Box>
      <Paper variant="outlined" sx={{ p: 3 }}>
        <Stack spacing={2}>
          <Typography component="h2" variant="h5">
            Rubrique, navigation et introduction
          </Typography>
          <Typography>
            Les libellés de consultation et le message du formulaire sont
            également traduisibles. Utilisez {"{title}"} et {"{url}"} dans les
            modèles de contact.
          </Typography>
          <TextField
            select
            label="Langue de la rubrique"
            value={locale}
            onChange={(e) => setLocale(e.target.value)}
          >
            {locales.map((l) => (
              <MenuItem key={l.code} value={l.code}>
                {l.label}
              </MenuItem>
            ))}
          </TextField>
          <FormControlLabel
            control={
              <Checkbox
                checked={configuration.showInNavigation}
                onChange={(e) =>
                  setConfiguration({
                    ...configuration,
                    showInNavigation: e.target.checked,
                  })
                }
              />
            }
            label="Afficher le lien Masterpieces dans la navigation"
          />
          <TextField
            select
            label="Œuvre d’ouverture"
            value={configuration.heroId ?? ""}
            onChange={(e) =>
              setConfiguration({
                ...configuration,
                heroId: e.target.value || null,
              })
            }
          >
            <MenuItem value="">Première fiche publiée</MenuItem>
            {items
              .filter((i) => i.published)
              .map((i) => (
                <MenuItem key={i.id} value={i.id}>
                  {i.published?.translations[defaultLocale]?.title}
                </MenuItem>
              ))}
          </TextField>
          {Object.entries(copyLabels).map(([field, label]) => (
            <LocalizedTextControl
              key={field}
              label={label}
              value={
                configuration.translations[locale]?.[
                  field as keyof typeof copyLabels
                ] ?? ""
              }
              multiline={["heading", "introduction", "similarMessage"].includes(
                field,
              )}
              maxLength={
                field === "introduction"
                  ? 5000
                  : field === "similarMessage"
                    ? 2000
                    : field === "heading"
                      ? 1000
                      : field === "seoDescription"
                        ? 500
                        : field === "similarSubject" || field === "title"
                          ? 240
                          : field === "exploreLabel" || field === "viewLabel"
                            ? 80
                            : 100
              }
              onChange={(value) =>
                setConfiguration({
                  ...configuration,
                  translations: {
                    ...configuration.translations,
                    [locale]: {
                      ...configuration.translations[locale],
                      [field]: value,
                    },
                  },
                })
              }
            />
          ))}
          <Stack direction="row" spacing={1}>
            <Button disabled={busy} onClick={() => void configure()}>
              Enregistrer la rubrique
            </Button>
            <Button
              disabled={busy}
              variant="contained"
              onClick={() => void configure(true)}
            >
              Publier la rubrique
            </Button>
          </Stack>
        </Stack>
      </Paper>
      <Dialog
        open={sourceDialog}
        onClose={() => {
          if (!busy) setSourceDialog(false);
        }}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle>
          {sourceMode === "create"
            ? "Ajouter depuis le catalogue"
            : sourceMode === "link"
              ? "Rattacher explicitement une source"
              : "Sélectionner des photographies supplémentaires"}
        </DialogTitle>
        <DialogContent>
          <Stack spacing={2}>
            <TextField
              label="Titre ou référence"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              fullWidth
            />
            {sources
              .filter(
                (s) =>
                  sourceMode !== "photos" || s.id === selected?.sourceArtworkId,
              )
              .map((s) => (
                <Button
                  key={s.id}
                  disabled={busy}
                  variant={source?.id === s.id ? "contained" : "outlined"}
                  onClick={() => {
                    setSource(s);
                    setPhotos([]);
                  }}
                >
                  <Stack direction="row" spacing={2}>
                    {s.media[0] && (
                      <Box
                        component="img"
                        src={
                          "/api/media/" + s.media[0].id + "?variant=thumbnail"
                        }
                        alt=""
                        sx={{ width: 52, height: 64, objectFit: "contain" }}
                      />
                    )}
                    <span>
                      {s.title ?? "Sans titre"} · {s.sourceId}
                    </span>
                  </Stack>
                </Button>
              ))}
            {source && sourceMode !== "link" && (
              <>
                <Typography>
                  Choisissez les photos à copier. Aucune autre image ne sera
                  ajoutée.
                </Typography>
                <Stack
                  direction="row"
                  useFlexGap
                  sx={{ flexWrap: "wrap", gap: 2 }}
                >
                  {source.media.map((photo) => (
                    <FormControlLabel
                      key={photo.id}
                      label={
                        <Box
                          component="img"
                          src={"/api/media/" + photo.id + "?variant=thumbnail"}
                          alt={photo.alt ?? ""}
                          sx={{ width: 88, height: 108, objectFit: "contain" }}
                        />
                      }
                      control={
                        <Checkbox
                          checked={photos.includes(photo.id)}
                          onChange={(e) =>
                            setPhotos((p) =>
                              e.target.checked
                                ? [...p, photo.id]
                                : p.filter((id) => id !== photo.id),
                            )
                          }
                        />
                      }
                    />
                  ))}
                </Stack>
              </>
            )}
            {sourceMode === "link" && (
              <Alert severity="warning">
                Le rattachement ne remplace aucun texte ni photo. Vérifiez
                l’identité de l’objet avant de confirmer.
              </Alert>
            )}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button disabled={busy} onClick={() => setSourceDialog(false)}>
            Annuler
          </Button>
          <Button
            disabled={
              busy || !source || (sourceMode === "photos" && !photos.length)
            }
            onClick={() => void confirmSource()}
          >
            Confirmer la sélection
          </Button>
        </DialogActions>
      </Dialog>
      <Dialog
        open={!!comparison}
        onClose={() => {
          if (!busy) setComparison(null);
        }}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle>Comparer avant de reprendre les textes</DialogTitle>
        <DialogContent>
          <Alert severity="info">
            Seuls les champs cochés remplacent le brouillon. Les photos et la
            version publiée sont conservées.
          </Alert>
          {comparison &&
            Object.entries(comparison.source).map(([code, texts]) =>
              Object.entries(texts).map(([field, value]) => {
                const key = code + ":" + field,
                  current =
                    comparison.current[code]?.[
                      field as keyof typeof fieldLimits
                    ] ?? "",
                  blank = !value?.trim();
                return (
                  <Paper key={key} variant="outlined" sx={{ p: 2, my: 1 }}>
                    <FormControlLabel
                      label={
                        code +
                        " · " +
                        fieldLabels[field as keyof typeof fieldLabels]
                      }
                      control={
                        <Checkbox
                          checked={!!choices[key]}
                          onChange={(e) =>
                            setChoices({ ...choices, [key]: e.target.checked })
                          }
                        />
                      }
                    />
                    <Typography variant="caption">Actuel</Typography>
                    <Typography sx={{ whiteSpace: "pre-wrap" }}>
                      {current || "(vide)"}
                    </Typography>
                    <Typography variant="caption">Source</Typography>
                    <Typography sx={{ whiteSpace: "pre-wrap" }}>
                      {value || "(vide)"}
                    </Typography>
                    {blank && (
                      <FormControlLabel
                        control={
                          <Checkbox
                            checked={!!empty[key]}
                            onChange={(e) =>
                              setEmpty({ ...empty, [key]: e.target.checked })
                            }
                          />
                        }
                        label="J’autorise explicitement l’effacement de ce champ"
                      />
                    )}
                  </Paper>
                );
              }),
            )}
        </DialogContent>
        <DialogActions>
          <Button disabled={busy} onClick={() => setComparison(null)}>
            Annuler
          </Button>
          <Button
            disabled={busy || !Object.values(choices).some(Boolean)}
            onClick={() => {
              if (selected && comparison)
                void run(
                  async () => {
                    const picked = Object.keys(choices)
                      .filter((k) => choices[k])
                      .map((k) => {
                        const [locale, field] = k.split(":");
                        return { locale, field, allowEmpty: !!empty[k] };
                      });
                    commit(
                      await request<Item>(selected.id + "/resync", {
                        method: "POST",
                        body: {
                          sourceRevision: comparison.sourceRevision,
                          choices: picked,
                        },
                        tag: tag({
                          id: selected.id,
                          revision: comparison.draftRevision,
                        }),
                        csrfCookie,
                      }),
                    );
                    setComparison(null);
                  },
                  "Reprise des champs choisis",
                  "Champs repris dans le brouillon. Rien n’a été publié.",
                );
            }}
          >
            Reprendre les champs sélectionnés
          </Button>
        </DialogActions>
      </Dialog>
      <Dialog
        open={deleting}
        onClose={() => {
          if (!busy) setDeleting(false);
        }}
      >
        <DialogTitle>
          Supprimer « {selectedTitle} » de Masterpieces ?
        </DialogTitle>
        <DialogContent>
          La fiche disparaîtra du site. L’œuvre source, son stock et ses
          fichiers restent conservés.
        </DialogContent>
        <DialogActions>
          <Button disabled={busy} onClick={() => setDeleting(false)}>
            Annuler
          </Button>
          <Button
            color="error"
            disabled={busy}
            onClick={() => void transition("delete")}
          >
            Supprimer cette fiche
          </Button>
        </DialogActions>
      </Dialog>
      <Dialog
        open={!!preview}
        onClose={() => setPreview(null)}
        maxWidth="lg"
        fullWidth
      >
        <DialogTitle>Aperçu privé du brouillon</DialogTitle>
        <DialogContent>
          {preview && (
            <Stack spacing={2}>
              <Typography variant="h3">{preview.title}</Typography>
              <Typography>{preview.artist}</Typography>
              <Typography sx={{ whiteSpace: "pre-wrap" }}>
                {preview.description}
              </Typography>
              <Stack direction="row" spacing={2}>
                {preview.media.map((m) => (
                  <Thumbnail key={m.id} id={m.id} />
                ))}
              </Stack>
            </Stack>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPreview(null)}>Fermer l’aperçu</Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
