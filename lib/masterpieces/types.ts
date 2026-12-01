export const fieldLimits = {
  title: 240,
  artist: 240,
  year: 160,
  medium: 1000,
  dimensions: 500,
  description: 20000,
  provenance: 20000,
  exhibitions: 20000,
  bibliography: 20000,
} as const;
export const fieldLabels = {
  title: "Titre",
  artist: "Artiste ou origine",
  year: "Datation de l’objet",
  medium: "Matériaux",
  dimensions: "Dimensions",
  description: "Description",
  provenance: "Provenance",
  exhibitions: "Expositions",
  bibliography: "Bibliographie",
} as const;
export const copyLabels = {
  title: "Titre de rubrique",
  navLabel: "Libellé de navigation",
  heading: "Chapeau éditorial",
  introduction: "Introduction",
  seoDescription: "Meta description",
  exploreLabel: "Lien vers la chronologie",
  yearIndexLabel: "Libellé de l’index",
  undatedLabel: "Groupe sans année",
  viewLabel: "Lien vers la fiche",
  similarLabel: "Lien d’objet similaire",
  similarSubject: "Sujet du contact similaire",
  similarMessage: "Message de contact similaire",
} as const;
export type Text = Partial<Record<keyof typeof fieldLimits, string>>;
export interface Document {
  passageYear: number | null;
  position: number;
  translations: Record<string, Text>;
  media: {
    id: string;
    alt: Record<string, string>;
    focus?: { x: number; y: number };
  }[];
}
export interface Item {
  id: string;
  slug: string;
  revision: string;
  sourceArtworkId: string | null;
  sourceKind: "artlogic" | "inventory" | null;
  draft: Document;
  published: Document | null;
  publishedVersion: string | null;
  updatedAt: string;
  deletedAt: string | null;
}
export interface Configuration {
  revision: string;
  draft: {
    showInNavigation: boolean;
    heroId: string | null;
    translations: Record<
      string,
      Partial<Record<keyof typeof copyLabels, string>>
    >;
  };
  published: Configuration["draft"] | null;
  publishedVersion: string | null;
}
export interface Workspace {
  items: Item[];
  configuration: Configuration;
  locales: string[];
  defaultLocale: string;
}
export interface Comparison {
  draftRevision: string;
  sourceRevision: string;
  sourceKind: string;
  current: Record<string, Text>;
  source: Record<string, Text>;
}
export const tag = (item: { id: string; revision: string }) =>
  '"masterpieces:' + item.id + ":" + item.revision + '"';
