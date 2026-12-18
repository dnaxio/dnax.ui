export default defineAppConfig({
  docd: {
    ui: {
      // Thème par défaut de la doc : sombre, palette zinc (comme ui-thing / shadcn).
      // Docd force alors `colorMode.preference = "dark"` (module config + middleware).
      colorMode: "dark",
      borderType: "dashed",
      header: {
        title: "Dnax UI",
      },
      transition: {
        name: "fade",
      },
    },
  },
});
