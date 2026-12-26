/** Fichier rendu en adresse `data:` par vite ; déclaré ici pour la CLI, qui ne charge pas `vite/client`. */
declare module "*.jpg?inline" {
  const url: string;
  export default url;
}
