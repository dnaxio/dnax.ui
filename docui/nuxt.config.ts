export default defineNuxtConfig({
  devServer: {
    port: 2009,
  },
  // Clé MapTiler des démos `<q-map>`. Clé de **navigateur**, publique par nature (elle
  // part dans chaque requête de tuiles, donc dans le bundle client) : à restreindre par
  // domaine dans la console MapTiler plutôt qu'à cacher. Une variable d'environnement
  // `NUXT_PUBLIC_MAPTILER_API_KEY` la surcharge.
  runtimeConfig: {
    public: {
      maptilerApiKey: "ScyscoQenj0f6qac3eD6",
    },
  },
  extends: ["@baybreezy/docd"],
  // Thème par défaut : sombre (docd.ui.colorMode = "dark" dans app.config.ts) + palette
  // zinc. Docd n'ajoute la classe `theme-*` qu'au montage client (customizer / plugin
  // theme-restore depuis localStorage) → on pose `theme-zinc` dans le HTML dès le SSR
  // pour que le premier rendu soit déjà en zinc (le customizer remplace la classe à chaud).
  app: {
    head: {
      htmlAttrs: { class: "theme-zinc" },
    },
  },
  // @dnax/ui est un *module* Nuxt (pas une layer) : son entrée racine est le
  // barrel runtime (index.ts → *.vue), que Node ne peut pas importer.
  // L'ajouter à `extends` fait charger packages/ui/index.ts par Node →
  // « Unknown file extension ".vue" ».
  modules: ["@dnax/ui", "./scripts/dnax-ui-meta"],
  // @nuxt/icon (via la layer Docd) détecte tous les `@iconify-json/*` installés et
  // les met dans son bundle serveur. Les 11 collections de démo (~55 Mo) ne servent
  // nul part ici : @dnax/ui embarque lui-même les icônes utilisées (sous-ensemble
  // par préfixe). On limite son bundle à `lucide` (les icônes de la chrome Docd).
  icon: {
    serverBundle: { collections: ["lucide"] },
  },
  // Composants locaux (blocs API + démos MDC) : noms plats, sans préfixe de dossier.
  components: [{ path: "~/components", pathPrefix: false }],
  css: ["~/assets/css/main.css"],
  llms: {
    domain: process.env.NUXT_SITE_URL || "http://localhost:3000",
    title: process.env.NUXT_SITE_NAME || "My Docs",
    description: "A starter documentation site powered by Docd.",
    // `full: false` **explicite** : `@baybreezy/docd` 0.4+ active `llms.full` par défaut,
    // donc `/llms-full.txt` était enregistré et son handler re-sérialise tout le contenu MDC
    // via remark-mdc → `Maximum call stack size exceeded` (récursion infinie dans le handler
    // `strong`). Bug tiers (@nuxt/content / @nuxtjs/mdc), cf. .memory/warnings.md.
    // `false` gagne sur le défaut du layer (defu : nos options sont prioritaires).
    full: false,
  },
});
