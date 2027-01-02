# Licences des composants tiers livrés (RoomBoard 0.1.6, Windows)

Relevé du 2026-11-30, tête `537dee06`, complété le 2026-12-04 pour la 0.1.2, le 2026-12-07 pour la 0.1.3, le 2026-12-25 pour la 0.1.4, le 2026-12-28 pour la 0.1.5 et la 0.1.6 (sections « Ajouté pour… », en fin de fichier). Il couvre ce que contiennent les installeurs NSIS et MSI de Tauri 2 : binaire de la coque, deux modules Wasm, application web, polices. Les composants du projet (`roomboard-*`, licence PolyForm-Shield-1.0.0) ne sont pas listés.

## À signaler (résumé)

- Aucune licence GPL, LGPL, AGPL, SSPL ni absence de licence parmi les crates et paquets npm livrés (preuve : section « Licences à signaler »).
- À traiter : `pdfjs-dist/standard_fonts/LICENSE_LIBERATION` est un texte GPL v2 avec exceptions (Liberation 1.x), pour quatre polices copiées dans `dist/pdfjs/standard_fonts/` ; la redistribution est permise (GPL v2 : le texte de la licence part avec les polices, dans le même dossier) ; exception (b) sur les produits physiques, sans effet pour un logiciel. Ce n'est pas un blocage, mais c'est la seule licence de type GPL de l'installeur : décision à garder ou à retirer ces quatre fichiers à Jérôme.
- MPL-2.0 : 5 crates (`selectors`, `cssparser`, `cssparser-macros`, `dtoa-short`, `option-ext`) ; mention de l'accès au source à joindre.
- Textes et mentions de copyright : ce fichier n'est pas copié dans l'installeur par `bundle.resources` ; il est joint à la release, à côté des installeurs, par `scripts/release/windows.ps1` (et couvert par `SHA256SUMS.txt`). Les `OFL.txt` partent avec les polices (`bundle.resources` copie `fonts/` entier). Les fichiers `LICENSE*` de pdf.js (`standard_fonts/LICENSE_LIBERATION`, `LICENSE_FOXIT`…) sont copiés dans `dist/pdfjs/` par `vite.config.ts`, qui ne saute que les fichiers `quickjs` (lecture de `SKIPPED`, `apps/web/vite.config.ts:16`).
- Non vérifié : contenu réel de `dist` (build impossible sur la VM sans wasm-bindgen) et mode de liaison du chargeur WebView2.

## Relevé : commandes et nombres

Commandes (depuis la racine du clone) :

```
# coque (dépendances normales et de build, cible Windows ; parcours du graphe resolve depuis roomboard-desktop, dep_kinds.kind null ou "build")
(cd apps/desktop/src-tauri && cargo metadata --format-version 1 --locked --offline --filter-platform x86_64-pc-windows-msvc)
# Wasm (idem depuis roomboard-wasm et roomboard-formats-wasm)
cargo metadata --format-version 1 --locked --offline --filter-platform wasm32-unknown-unknown
# web
pnpm install --frozen-lockfile
pnpm licenses list --prod --json --filter @roomboard/web
# contrôle existant
node scripts/controle-licences.mjs   # sortie : 594 crates, 149 paquets npm contrôlés, 3 exception(s) ; OK
# absences
grep -ciE 'deckcraft|mathlive' Cargo.lock apps/desktop/src-tauri/Cargo.lock pnpm-lock.yaml   # 0, 0, 0
```

| groupe | composants tiers |
|---|---|
| Coque Rust (`apps/desktop/src-tauri`, avec `roomboard-shell`) | 255 |
| Modules Wasm (`roomboard-wasm`, `roomboard-formats-wasm`) | 76 propres (61 autres déjà dans la coque : voir colonne « aussi Wasm ») ; 137 au total |
| npm (production, groupés par vite) | 22 relevés dont 2 non livrés = 20 livrés |
| Polices (`apps/web/public/fonts`) | 5 dossiers, 7 familles, 26 fichiers |
| Ressources de `pdfjs-dist` copiées dans `dist/pdfjs` | 5 jeux (voir plus bas) |

Périmètre vérifié : `tauri.conf.json` ne déclare aucun sidecar (`externalBin`) ; `roomboard-office` n'existe pas dans ce dépôt (aucune occurrence dans les `Cargo.toml` ni les `.json`). Ni DeckCraft ni MathLive : zéro occurrence dans les trois verrous. `bundle.windows.webviewInstallMode` est absent de `tauri.conf.json` : valeur par défaut de Tauri 2 (`downloadBootstrapper`, installation silencieuse du WebView2 par le programme d'amorçage Microsoft au besoin) ; WebView2 n'est donc pas livré dans l'installeur et sa licence (Microsoft) ne s'applique pas à notre distribution.

## Coque Rust (255 crates)

Cible `x86_64-pc-windows-msvc`. Une expression « A OR B » se lit : l'utilisateur du composant choisit ; nous retenons MIT quand il est proposé.

| nom | version | licence SPDX | dépôt | aussi Wasm |
|---|---|---|---|---|
| adler2 | 2.0.1 | 0BSD OR MIT OR Apache-2.0 | https://github.com/oyvindln/adler2 | oui |
| aho-corasick | 1.1.5 | Unlicense OR MIT | https://github.com/BurntSushi/aho-corasick |  |
| alloc-no-stdlib | 3.0.0 | BSD-3-Clause | https://github.com/dropbox/rust-alloc-no-stdlib |  |
| alloc-stdlib | 0.3.0 | BSD-3-Clause | https://github.com/dropbox/rust-alloc-no-stdlib |  |
| anyhow | 1.0.104 | MIT OR Apache-2.0 | https://github.com/dtolnay/anyhow |  |
| autocfg | 1.5.1 | Apache-2.0 OR MIT | https://github.com/cuviper/autocfg | oui |
| base64 | 0.23.1 | MIT OR Apache-2.0 | https://github.com/marshallpierce/rust-base64 |  |
| bit-set | 0.8.0 | Apache-2.0 OR MIT | https://github.com/contain-rs/bit-set |  |
| bit-vec | 0.8.0 | Apache-2.0 OR MIT | https://github.com/contain-rs/bit-vec |  |
| bitflags | 2.13.2 | MIT OR Apache-2.0 | https://github.com/bitflags/bitflags | oui |
| block-buffer | 0.10.4 | MIT OR Apache-2.0 | https://github.com/RustCrypto/utils | oui |
| brotli | 9.1.3 | BSD-3-Clause AND MIT | https://github.com/dropbox/rust-brotli |  |
| brotli-decompressor | 6.3.2 | BSD-3-Clause/MIT | https://github.com/dropbox/rust-brotli-decompressor |  |
| bs58 | 0.5.1 | MIT/Apache-2.0 | https://github.com/Nullus157/bs58-rs |  |
| bytemuck | 1.25.2 | Zlib OR Apache-2.0 OR MIT | https://github.com/Lokathor/bytemuck | oui |
| bytemuck_derive | 1.12.1 | Zlib OR Apache-2.0 OR MIT | https://github.com/Lokathor/bytemuck | oui |
| byteorder | 1.5.0 | Unlicense OR MIT | https://github.com/BurntSushi/byteorder | oui |
| byteorder-lite | 0.1.0 | Unlicense OR MIT | https://github.com/image-rs/byteorder-lite | oui |
| bytes | 1.12.1 | MIT | https://github.com/tokio-rs/bytes |  |
| camino | 1.2.6 | MIT OR Apache-2.0 | https://github.com/camino-rs/camino |  |
| cargo_metadata | 0.19.2 | MIT | https://github.com/oli-obk/cargo_metadata |  |
| cargo_toml | 1.0.1 | Apache-2.0 OR MIT | https://gitlab.com/lib.rs/cargo_toml |  |
| cargo-platform | 0.1.9 | MIT OR Apache-2.0 | https://github.com/rust-lang/cargo |  |
| cc | 1.11.2 | MIT OR Apache-2.0 | https://github.com/rust-lang/cc-rs |  |
| cfb | 0.14.0 | MIT | https://github.com/mdsteele/rust-cfb |  |
| cfg-if | 1.0.5 | MIT OR Apache-2.0 | https://github.com/rust-lang/cfg-if | oui |
| chrono | 0.4.45 | MIT OR Apache-2.0 | https://github.com/chronotope/chrono |  |
| cookie | 0.18.3 | MIT OR Apache-2.0 | https://github.com/SergioBenitez/cookie-rs |  |
| cpufeatures | 0.2.17 | MIT OR Apache-2.0 | https://github.com/RustCrypto/utils |  |
| crc32fast | 1.5.5 | MIT OR Apache-2.0 | https://github.com/srijs/rust-crc32fast | oui |
| crossbeam-channel | 0.5.17 | MIT OR Apache-2.0 | https://github.com/crossbeam-rs/crossbeam |  |
| crossbeam-utils | 0.8.23 | MIT OR Apache-2.0 | https://github.com/crossbeam-rs/crossbeam | oui |
| crypto-common | 0.1.7 | MIT OR Apache-2.0 | https://github.com/RustCrypto/traits | oui |
| cssparser | 0.37.0 | MPL-2.0 | https://github.com/servo/rust-cssparser |  |
| cssparser-macros | 0.7.1 | MPL-2.0 | https://github.com/servo/rust-cssparser |  |
| ctor | 1.0.14 | Apache-2.0 OR MIT | https://github.com/mmastrac/linktime |  |
| darling | 0.24.1 | MIT | https://github.com/TedDriggs/darling |  |
| darling_core | 0.24.1 | MIT | https://github.com/TedDriggs/darling |  |
| darling_macro | 0.24.1 | MIT | https://github.com/TedDriggs/darling |  |
| deranged | 0.5.9 | MIT OR Apache-2.0 | https://github.com/jhpratt/deranged |  |
| derive_more | 2.1.1 | MIT | https://github.com/JelteF/derive_more |  |
| derive_more-impl | 2.1.1 | MIT | https://github.com/JelteF/derive_more |  |
| digest | 0.10.7 | MIT OR Apache-2.0 | https://github.com/RustCrypto/traits | oui |
| dirs | 7.0.0 | MIT OR Apache-2.0 | https://codeberg.org/dirs/dirs-rs |  |
| dirs-sys | 0.5.0 | MIT OR Apache-2.0 | https://github.com/dirs-dev/dirs-sys-rs |  |
| displaydoc | 0.2.7 | MIT OR Apache-2.0 | https://github.com/yaahc/displaydoc |  |
| dom_query | 0.28.0 | MIT | https://github.com/niklak/dom_query |  |
| dpi | 0.1.2 | Apache-2.0 AND MIT | https://github.com/rust-windowing/winit |  |
| dtoa | 1.0.11 | MIT OR Apache-2.0 | https://github.com/dtolnay/dtoa |  |
| dtoa-short | 0.3.5 | MPL-2.0 | https://github.com/upsuper/dtoa-short |  |
| dunce | 1.0.5 | CC0-1.0 OR MIT-0 OR Apache-2.0 | https://gitlab.com/kornelski/dunce |  |
| dyn-clone | 1.0.20 | MIT OR Apache-2.0 | https://github.com/dtolnay/dyn-clone |  |
| embed-resource | 3.0.12 | MIT | https://github.com/nabijaczleweli/rust-embed-resource |  |
| equivalent | 1.0.3 | Apache-2.0 OR MIT | https://github.com/indexmap-rs/equivalent | oui |
| erased-serde | 0.4.11 | MIT OR Apache-2.0 | https://github.com/dtolnay/erased-serde |  |
| fastrand | 2.5.0 | Apache-2.0 OR MIT | https://github.com/smol-rs/fastrand | oui |
| fdeflate | 0.3.7 | MIT OR Apache-2.0 | https://github.com/image-rs/fdeflate | oui |
| find-msvc-tools | 0.1.15 | MIT OR Apache-2.0 | https://github.com/rust-lang/cc-rs |  |
| flate2 | 1.1.11 | MIT OR Apache-2.0 | https://github.com/rust-lang/flate2-rs | oui |
| fnv | 1.0.7 | Apache-2.0 / MIT | https://github.com/servo/rust-fnv |  |
| foldhash | 0.2.0 | Zlib | https://github.com/orlp/foldhash |  |
| form_urlencoded | 1.2.3 | MIT OR Apache-2.0 | https://github.com/servo/rust-url |  |
| generic-array | 0.14.7 | MIT | https://github.com/fizyk20/generic-array | oui |
| getrandom | 0.3.4 | MIT OR Apache-2.0 | https://github.com/rust-random/getrandom |  |
| getrandom | 0.4.3 | MIT OR Apache-2.0 | https://github.com/rust-random/getrandom | oui |
| glob | 0.3.4 | MIT OR Apache-2.0 | https://github.com/rust-lang/glob |  |
| hashbrown | 0.12.3 | MIT OR Apache-2.0 | https://github.com/rust-lang/hashbrown |  |
| hashbrown | 0.17.1 | MIT OR Apache-2.0 | https://github.com/rust-lang/hashbrown | oui |
| heck | 0.5.0 | MIT OR Apache-2.0 | https://github.com/withoutboats/heck |  |
| hex | 0.4.3 | MIT OR Apache-2.0 | https://github.com/KokaKiwi/rust-hex |  |
| html5ever | 0.39.0 | MIT OR Apache-2.0 | https://github.com/servo/html5ever |  |
| http | 1.5.0 | MIT OR Apache-2.0 | https://github.com/hyperium/http |  |
| ico | 0.6.0 | MIT | https://github.com/mdsteele/rust-ico |  |
| icu_collections | 2.4.0 | Unicode-3.0 | https://github.com/unicode-org/icu4x |  |
| icu_locale_core | 2.4.0 | Unicode-3.0 | https://github.com/unicode-org/icu4x |  |
| icu_normalizer | 2.4.0 | Unicode-3.0 | https://github.com/unicode-org/icu4x |  |
| icu_normalizer_data | 2.4.0 | Unicode-3.0 | https://github.com/unicode-org/icu4x |  |
| icu_properties | 2.4.0 | Unicode-3.0 | https://github.com/unicode-org/icu4x |  |
| icu_properties_data | 2.4.0 | Unicode-3.0 | https://github.com/unicode-org/icu4x |  |
| icu_provider | 2.4.0 | Unicode-3.0 | https://github.com/unicode-org/icu4x |  |
| ident_case | 1.0.1 | MIT/Apache-2.0 | https://github.com/TedDriggs/ident_case |  |
| idna | 1.1.0 | MIT OR Apache-2.0 | https://github.com/servo/rust-url/ |  |
| idna_adapter | 1.2.2 | Apache-2.0 OR MIT | https://github.com/hsivonen/idna_adapter |  |
| image | 0.25.10 | MIT OR Apache-2.0 | https://github.com/image-rs/image |  |
| indexmap | 1.9.3 | Apache-2.0 OR MIT | https://github.com/bluss/indexmap |  |
| indexmap | 2.14.2 | Apache-2.0 OR MIT | https://github.com/indexmap-rs/indexmap | oui |
| infer | 0.22.0 | MIT | https://github.com/bojand/infer |  |
| itoa | 1.0.19 | MIT OR Apache-2.0 | https://github.com/dtolnay/itoa | oui |
| jiff | 0.2.46 | Unlicense OR MIT | https://github.com/BurntSushi/jiff |  |
| jiff-core | 0.1.8 | Unlicense OR MIT | https://github.com/BurntSushi/jiff |  |
| jiff-tzdb | 0.1.10 | Unlicense OR MIT | https://github.com/BurntSushi/jiff |  |
| jiff-tzdb-platform | 0.1.3 | Unlicense OR MIT | https://github.com/BurntSushi/jiff |  |
| json-patch | 4.2.0 | MIT/Apache-2.0 | https://github.com/idubrov/json-patch |  |
| jsonptr | 0.7.1 | MIT OR Apache-2.0 | https://github.com/chanced/jsonptr |  |
| keyboard-types | 0.8.3 | MIT OR Apache-2.0 | https://github.com/rust-windowing/keyboard-types |  |
| libc | 0.2.191 | MIT OR Apache-2.0 | https://github.com/rust-lang/libc |  |
| litemap | 0.8.3 | Unicode-3.0 | https://github.com/unicode-org/icu4x |  |
| lock_api | 0.4.14 | MIT OR Apache-2.0 | https://github.com/Amanieu/parking_lot | oui |
| log | 0.4.35 | MIT OR Apache-2.0 | https://github.com/rust-lang/log | oui |
| markup5ever | 0.39.0 | MIT OR Apache-2.0 | https://github.com/servo/html5ever |  |
| memchr | 2.8.3 | Unlicense OR MIT | https://github.com/BurntSushi/memchr | oui |
| mime | 0.3.18 | MIT OR Apache-2.0 | https://github.com/hyperium/mime |  |
| miniz_oxide | 0.8.9 | MIT OR Zlib OR Apache-2.0 | https://github.com/Frommi/miniz_oxide/tree/master/miniz_oxide | oui |
| miniz_oxide | 0.9.1 | MIT OR Zlib OR Apache-2.0 | https://github.com/Frommi/miniz_oxide/tree/master/miniz_oxide | oui |
| mio | 1.2.5 | MIT | https://github.com/tokio-rs/mio |  |
| moxcms | 0.8.1 | BSD-3-Clause OR Apache-2.0 | https://github.com/awxkee/moxcms |  |
| muda | 0.20.0 | Apache-2.0 OR MIT | https://github.com/tauri-apps/muda |  |
| new_debug_unreachable | 1.0.6 | MIT | https://github.com/mbrubeck/rust-debug-unreachable |  |
| num-conv | 0.2.2 | MIT OR Apache-2.0 | https://github.com/jhpratt/num-conv |  |
| num-traits | 0.2.19 | MIT OR Apache-2.0 | https://github.com/rust-num/num-traits | oui |
| once_cell | 1.21.4 | MIT OR Apache-2.0 | https://github.com/matklad/once_cell | oui |
| open | 5.4.5 | MIT | https://github.com/Byron/open-rs |  |
| option-ext | 0.2.0 | MPL-2.0 | https://github.com/soc/option-ext |  |
| parking_lot | 0.12.5 | MIT OR Apache-2.0 | https://github.com/Amanieu/parking_lot |  |
| parking_lot_core | 0.9.12 | MIT OR Apache-2.0 | https://github.com/Amanieu/parking_lot | oui |
| percent-encoding | 2.3.2 | MIT OR Apache-2.0 | https://github.com/servo/rust-url/ |  |
| phf | 0.13.1 | MIT | https://github.com/rust-phf/rust-phf |  |
| phf_codegen | 0.13.1 | MIT | https://github.com/rust-phf/rust-phf |  |
| phf_generator | 0.13.1 | MIT | https://github.com/rust-phf/rust-phf |  |
| phf_macros | 0.13.1 | MIT | https://github.com/rust-phf/rust-phf |  |
| phf_shared | 0.13.1 | MIT | https://github.com/rust-phf/rust-phf |  |
| pin-project-lite | 0.2.17 | Apache-2.0 OR MIT | https://github.com/taiki-e/pin-project-lite | oui |
| plist | 1.10.3 | MIT | https://github.com/ebarnard/rust-plist/ |  |
| png | 0.18.1 | MIT OR Apache-2.0 | https://github.com/image-rs/image-png | oui |
| potential_utf | 0.1.6 | Unicode-3.0 | https://github.com/unicode-org/icu4x |  |
| powerfmt | 0.2.1 | MIT OR Apache-2.0 | https://github.com/jhpratt/powerfmt |  |
| precomputed-hash | 0.1.1 | MIT | https://github.com/emilio/precomputed-hash |  |
| proc-macro2 | 1.0.107 | MIT OR Apache-2.0 | https://github.com/dtolnay/proc-macro2 | oui |
| pxfm | 0.1.30 | BSD-3-Clause OR Apache-2.0 | https://github.com/awxkee/pxfm |  |
| quick-xml | 0.42.0 | MIT | https://github.com/tafia/quick-xml | oui |
| quote | 1.0.47 | MIT OR Apache-2.0 | https://github.com/dtolnay/quote | oui |
| rand_core | 0.10.1 | MIT OR Apache-2.0 | https://github.com/rust-random/rand_core | oui |
| raw-window-handle | 0.6.2 | MIT OR Apache-2.0 OR Zlib | https://github.com/rust-windowing/raw-window-handle |  |
| ref-cast | 1.0.27 | MIT OR Apache-2.0 | https://github.com/dtolnay/ref-cast |  |
| ref-cast-impl | 1.0.27 | MIT OR Apache-2.0 | https://github.com/dtolnay/ref-cast |  |
| regex | 1.13.1 | MIT OR Apache-2.0 | https://github.com/rust-lang/regex |  |
| regex-automata | 0.4.18 | MIT OR Apache-2.0 | https://github.com/rust-lang/regex |  |
| regex-syntax | 0.8.11 | MIT OR Apache-2.0 | https://github.com/rust-lang/regex |  |
| rfd | 0.17.2 | MIT | https://github.com/PolyMeilex/rfd |  |
| rustc_version | 0.4.1 | MIT OR Apache-2.0 | https://github.com/djc/rustc-version-rs |  |
| rustc-hash | 2.1.3 | Apache-2.0 OR MIT | https://github.com/rust-lang/rustc-hash | oui |
| same-file | 1.0.6 | Unlicense/MIT | https://github.com/BurntSushi/same-file |  |
| schemars | 0.8.22 | MIT | https://github.com/GREsau/schemars |  |
| schemars | 0.9.0 | MIT | https://github.com/GREsau/schemars |  |
| schemars | 1.2.3 | MIT | https://github.com/GREsau/schemars |  |
| schemars_derive | 0.8.22 | MIT | https://github.com/GREsau/schemars |  |
| scopeguard | 1.2.0 | MIT OR Apache-2.0 | https://github.com/bluss/scopeguard | oui |
| selectors | 0.38.0 | MPL-2.0 | https://github.com/servo/stylo |  |
| semver | 1.0.28 | MIT OR Apache-2.0 | https://github.com/dtolnay/semver |  |
| serde | 1.0.229 | MIT OR Apache-2.0 | https://github.com/serde-rs/serde | oui |
| serde_core | 1.0.229 | MIT OR Apache-2.0 | https://github.com/serde-rs/serde | oui |
| serde_derive | 1.0.229 | MIT OR Apache-2.0 | https://github.com/serde-rs/serde | oui |
| serde_derive_internals | 0.29.1 | MIT OR Apache-2.0 | https://github.com/serde-rs/serde |  |
| serde_json | 1.0.157 | MIT OR Apache-2.0 | https://github.com/serde-rs/json | oui |
| serde_repr | 0.1.21 | MIT OR Apache-2.0 | https://github.com/dtolnay/serde-repr |  |
| serde_spanned | 1.1.3 | MIT OR Apache-2.0 | https://github.com/toml-rs/toml |  |
| serde_with | 3.24.0 | MIT OR Apache-2.0 | https://github.com/jonasbb/serde_with/ |  |
| serde_with_macros | 3.24.0 | MIT OR Apache-2.0 | https://github.com/jonasbb/serde_with/ |  |
| serde-untagged | 0.1.9 | MIT OR Apache-2.0 | https://github.com/dtolnay/serde-untagged |  |
| serialize-to-javascript | 0.1.2 | MIT OR Apache-2.0 | https://github.com/chippers/serialize-to-javascript |  |
| serialize-to-javascript-impl | 0.1.2 | MIT OR Apache-2.0 | https://github.com/chippers/serialize-to-javascript |  |
| servo_arc | 0.4.3 | MIT OR Apache-2.0 | https://github.com/servo/stylo |  |
| sha2 | 0.10.9 | MIT OR Apache-2.0 | https://github.com/RustCrypto/hashes | oui |
| shlex | 2.0.1 | MIT OR Apache-2.0 | https://github.com/comex/rust-shlex |  |
| simd-adler32 | 0.3.10 | MIT | https://github.com/mcountryman/simd-adler32 | oui |
| siphasher | 1.0.4 | MIT OR Apache-2.0 | https://github.com/jedisct1/rust-siphash | oui |
| smallvec | 1.16.5 | MIT OR Apache-2.0 | https://github.com/servo/rust-smallvec | oui |
| socket2 | 0.6.5 | MIT OR Apache-2.0 | https://github.com/rust-lang/socket2 |  |
| softbuffer | 0.4.8 | MIT OR Apache-2.0 | https://github.com/rust-windowing/softbuffer |  |
| stable_deref_trait | 1.2.1 | MIT OR Apache-2.0 | https://github.com/storyyeller/stable_deref_trait | oui |
| static_vcruntime | 3.0.0 | MIT OR Apache-2.0 OR Zlib | https://github.com/ChrisDenton/static_vcruntime |  |
| string_cache | 0.9.0 | MIT OR Apache-2.0 | https://github.com/servo/string-cache |  |
| string_cache_codegen | 0.6.1 | MIT OR Apache-2.0 | https://github.com/servo/string-cache |  |
| strsim | 0.11.1 | MIT | https://github.com/rapidfuzz/strsim-rs |  |
| syn | 2.0.119 | MIT OR Apache-2.0 | https://github.com/dtolnay/syn | oui |
| syn | 3.0.10 | MIT OR Apache-2.0 | https://github.com/dtolnay/syn | oui |
| synstructure | 0.14.0 | MIT | https://github.com/mystor/synstructure | oui |
| tao | 0.37.2 | Apache-2.0 | https://github.com/tauri-apps/tao |  |
| tauri | 2.12.5 | Apache-2.0 OR MIT | https://github.com/tauri-apps/tauri |  |
| tauri-build | 2.7.4 | Apache-2.0 OR MIT | https://github.com/tauri-apps/tauri |  |
| tauri-codegen | 2.7.4 | Apache-2.0 OR MIT | https://github.com/tauri-apps/tauri |  |
| tauri-macros | 2.7.4 | Apache-2.0 OR MIT | https://github.com/tauri-apps/tauri |  |
| tauri-plugin | 2.7.4 | Apache-2.0 OR MIT | https://github.com/tauri-apps/tauri |  |
| tauri-plugin-dialog | 2.8.4 | Apache-2.0 OR MIT | https://github.com/tauri-apps/plugins-workspace |  |
| tauri-plugin-fs | 2.7.1 | Apache-2.0 OR MIT | https://github.com/tauri-apps/plugins-workspace |  |
| tauri-runtime | 2.12.2 | Apache-2.0 OR MIT | https://github.com/tauri-apps/tauri |  |
| tauri-runtime-wry | 2.12.3 | Apache-2.0 OR MIT | https://github.com/tauri-apps/tauri |  |
| tauri-utils | 2.10.4 | Apache-2.0 OR MIT | https://github.com/tauri-apps/tauri |  |
| tauri-winres | 0.3.7 | MIT | https://github.com/tauri-apps/winres |  |
| tendril | 0.5.1 | MIT OR Apache-2.0 | https://github.com/servo/html5ever |  |
| thiserror | 2.0.21 | MIT OR Apache-2.0 | https://github.com/dtolnay/thiserror | oui |
| thiserror-impl | 2.0.21 | MIT OR Apache-2.0 | https://github.com/dtolnay/thiserror | oui |
| time | 0.3.55 | MIT OR Apache-2.0 | https://github.com/time-rs/time |  |
| time-core | 0.1.9 | MIT OR Apache-2.0 | https://github.com/time-rs/time |  |
| time-macros | 0.2.32 | MIT OR Apache-2.0 | https://github.com/time-rs/time |  |
| tinystr | 0.8.5 | Unicode-3.0 | https://github.com/unicode-org/icu4x |  |
| tinyvec | 1.13.3 | Zlib OR Apache-2.0 OR MIT | https://github.com/Lokathor/tinyvec |  |
| tokio | 1.54.1 | MIT | https://github.com/tokio-rs/tokio |  |
| toml | 1.2.1+spec-1.1.0 | MIT OR Apache-2.0 | https://github.com/toml-rs/toml |  |
| toml_datetime | 1.1.3+spec-1.1.0 | MIT OR Apache-2.0 | https://github.com/toml-rs/toml |  |
| toml_parser | 1.1.5+spec-1.1.0 | MIT OR Apache-2.0 | https://github.com/toml-rs/toml |  |
| toml_writer | 1.2.0+spec-1.1.0 | MIT OR Apache-2.0 | https://github.com/toml-rs/toml |  |
| tracing | 0.1.44 | MIT | https://github.com/tokio-rs/tracing |  |
| tracing-attributes | 0.1.31 | MIT | https://github.com/tokio-rs/tracing |  |
| tracing-core | 0.1.36 | MIT | https://github.com/tokio-rs/tracing |  |
| tray-icon | 0.25.1 | MIT OR Apache-2.0 | https://github.com/tauri-apps/tray-icon |  |
| typeid | 1.0.3 | MIT OR Apache-2.0 | https://github.com/dtolnay/typeid |  |
| typenum | 1.20.1 | MIT OR Apache-2.0 | https://github.com/paholg/typenum | oui |
| unicode-ident | 1.0.27 | (MIT OR Apache-2.0) AND Unicode-3.0 | https://github.com/dtolnay/unicode-ident | oui |
| unicode-segmentation | 1.13.3 | MIT OR Apache-2.0 | https://github.com/unicode-rs/unicode-segmentation |  |
| url | 2.5.9 | MIT OR Apache-2.0 | https://github.com/servo/rust-url |  |
| urlpattern | 0.6.0 | MIT | https://github.com/denoland/rust-urlpattern |  |
| utf_types | 1.0.0 | Apache-2.0 OR MIT | https://github.com/hsivonen/utf_types |  |
| utf8_iter | 1.1.0 | Apache-2.0 OR MIT | https://github.com/hsivonen/utf8_iter |  |
| uuid | 1.29.2 | Apache-2.0 OR MIT | https://github.com/uuid-rs/uuid |  |
| version_check | 0.9.5 | MIT/Apache-2.0 | https://github.com/SergioBenitez/version_check | oui |
| vswhom | 0.1.0 | MIT | https://github.com/nabijaczleweli/vswhom.rs |  |
| vswhom-sys | 0.1.3 | MIT | https://github.com/nabijaczleweli/vswhom-sys.rs |  |
| walkdir | 2.5.0 | Unlicense/MIT | https://github.com/BurntSushi/walkdir |  |
| web_atoms | 0.2.6 | MIT OR Apache-2.0 | https://github.com/servo/html5ever |  |
| web-time | 1.1.0 | MIT OR Apache-2.0 | https://github.com/daxpedda/web-time |  |
| webview2-com | 0.39.1 | MIT | https://github.com/wravery/webview2-rs |  |
| webview2-com-macros | 0.8.1 | MIT | https://github.com/wravery/webview2-rs |  |
| webview2-com-sys | 0.39.1 | MIT | https://github.com/wravery/webview2-rs |  |
| widestring | 1.2.1 | MIT OR Apache-2.0 | https://github.com/VoidStarKat/widestring-rs |  |
| winapi-util | 0.1.11 | Unlicense OR MIT | https://github.com/BurntSushi/winapi-util |  |
| window-vibrancy | 0.8.1 | Apache-2.0 OR MIT | https://github.com/tauri-apps/tauri-plugin-vibrancy |  |
| windows | 0.62.2 | MIT OR Apache-2.0 | https://github.com/microsoft/windows-rs |  |
| windows-collections | 0.3.2 | MIT OR Apache-2.0 | https://github.com/microsoft/windows-rs |  |
| windows-core | 0.62.2 | MIT OR Apache-2.0 | https://github.com/microsoft/windows-rs |  |
| windows-future | 0.3.2 | MIT OR Apache-2.0 | https://github.com/microsoft/windows-rs |  |
| windows-implement | 0.60.2 | MIT OR Apache-2.0 | https://github.com/microsoft/windows-rs |  |
| windows-interface | 0.59.3 | MIT OR Apache-2.0 | https://github.com/microsoft/windows-rs |  |
| windows-link | 0.2.1 | MIT OR Apache-2.0 | https://github.com/microsoft/windows-rs |  |
| windows-numerics | 0.3.1 | MIT OR Apache-2.0 | https://github.com/microsoft/windows-rs |  |
| windows-result | 0.4.1 | MIT OR Apache-2.0 | https://github.com/microsoft/windows-rs |  |
| windows-strings | 0.5.1 | MIT OR Apache-2.0 | https://github.com/microsoft/windows-rs |  |
| windows-sys | 0.61.2 | MIT OR Apache-2.0 | https://github.com/microsoft/windows-rs |  |
| windows-threading | 0.2.1 | MIT OR Apache-2.0 | https://github.com/microsoft/windows-rs |  |
| windows-version | 0.1.7 | MIT OR Apache-2.0 | https://github.com/microsoft/windows-rs |  |
| winnow | 1.0.5 | MIT | https://github.com/winnow-rs/winnow |  |
| winreg | 0.56.0 | MIT | https://github.com/gentoo90/winreg-rs |  |
| writeable | 0.6.4 | Unicode-3.0 | https://github.com/unicode-org/icu4x |  |
| wry | 0.57.2 | Apache-2.0 OR MIT | https://github.com/tauri-apps/wry |  |
| xcap | 0.9.10 | Apache-2.0 | https://github.com/nashaofu/xcap |  |
| yoke | 0.8.4 | Unicode-3.0 | https://github.com/unicode-org/icu4x | oui |
| yoke-derive | 0.8.4 | Unicode-3.0 | https://github.com/unicode-org/icu4x | oui |
| zerofrom | 0.1.8 | Unicode-3.0 | https://github.com/unicode-org/icu4x | oui |
| zerofrom-derive | 0.1.8 | Unicode-3.0 | https://github.com/unicode-org/icu4x | oui |
| zerotrie | 0.2.5 | Unicode-3.0 | https://github.com/unicode-org/icu4x |  |
| zerovec | 0.11.9 | Unicode-3.0 | https://github.com/unicode-org/icu4x |  |
| zerovec-derive | 0.11.7 | Unicode-3.0 | https://github.com/unicode-org/icu4x |  |
| zlib-rs | 0.6.8 | Zlib | https://github.com/trifectatechfoundation/zlib-rs | oui |
| zmij | 1.0.23 | MIT | https://github.com/dtolnay/zmij | oui |

## Modules Wasm (76 crates propres)

Cible `wasm32-unknown-unknown`. Les 61 crates déjà présents dans la coque (même version) ne sont pas répétés.

| nom | version | licence SPDX | dépôt |
|---|---|---|---|
| arc-swap | 1.9.5 | MIT OR Apache-2.0 | https://github.com/vorner/arc-swap |
| arrayref | 0.3.9 | BSD-2-Clause | https://github.com/droundy/arrayref |
| arrayvec | 0.7.8 | MIT OR Apache-2.0 | https://github.com/bluss/arrayvec |
| async-lock | 3.5.0 | Apache-2.0 OR MIT | https://github.com/smol-rs/async-lock |
| async-trait | 0.1.92 | MIT OR Apache-2.0 | https://github.com/dtolnay/async-trait |
| atoi_simd | 0.18.1 | MIT OR Apache-2.0 | https://github.com/RoDmitry/atoi_simd |
| base64 | 0.22.1 | MIT OR Apache-2.0 | https://github.com/marshallpierce/rust-base64 |
| bumpalo | 3.20.4 | MIT OR Apache-2.0 | https://github.com/fitzgen/bumpalo |
| calamine | 0.38.0 | MIT | https://github.com/tafia/calamine |
| codepage | 0.1.3 | Apache-2.0 OR MIT | https://github.com/hsivonen/codepage |
| color_quant | 1.1.0 | MIT | https://github.com/image-rs/color_quant |
| constant_time_eq | 0.6.1 | CC0-1.0 OR MIT-0 OR Apache-2.0 | https://codeberg.org/cesarb/constant_time_eq |
| core_maths | 0.1.1 | MIT | https://github.com/robertbastian/core_maths |
| dashmap | 6.2.1 | MIT | https://github.com/xacrimon/dashmap |
| debug_unsafe | 0.1.4 | MIT OR Apache-2.0 | https://github.com/RoDmitry/debug_unsafe |
| encoding_rs | 0.8.44 | (Apache-2.0 OR MIT) AND BSD-3-Clause | https://github.com/hsivonen/encoding_rs |
| euclid | 0.22.14 | MIT OR Apache-2.0 | https://github.com/servo/euclid |
| event-listener | 5.4.2 | Apache-2.0 OR MIT | https://github.com/smol-rs/event-listener |
| event-listener-strategy | 0.5.4 | Apache-2.0 OR MIT | https://github.com/smol-rs/event-listener-strategy |
| fast-float2 | 0.2.4 | MIT OR Apache-2.0 | https://github.com/Alexhuszagh/fast-float-rust |
| float-cmp | 0.9.0 | MIT | https://github.com/mikedilger/float-cmp |
| font-types | 0.11.3 | MIT OR Apache-2.0 | https://github.com/googlefonts/fontations |
| freedraw | 1.0.4 | MIT | https://github.com/ducflair/freedraw |
| futures-core | 0.3.34 | MIT OR Apache-2.0 | https://github.com/rust-lang/futures-rs |
| futures-io | 0.3.34 | MIT OR Apache-2.0 | https://github.com/rust-lang/futures-rs |
| futures-macro | 0.3.34 | MIT OR Apache-2.0 | https://github.com/rust-lang/futures-rs |
| futures-task | 0.3.34 | MIT OR Apache-2.0 | https://github.com/rust-lang/futures-rs |
| futures-util | 0.3.34 | MIT OR Apache-2.0 | https://github.com/rust-lang/futures-rs |
| gif | 0.14.2 | MIT OR Apache-2.0 | https://github.com/image-rs/image-gif |
| hashbrown | 0.14.5 | MIT OR Apache-2.0 | https://github.com/rust-lang/hashbrown |
| i_float | 5.0.0 | MIT | https://github.com/iShape-Rust/iFloat |
| i_key_sort | 0.12.0 | MIT | https://github.com/iShape-Rust/iKeySort |
| i_overlay | 9.2.0 | MIT OR Apache-2.0 | https://github.com/iShape-Rust/iOverlay |
| i_shape | 5.0.0 | MIT | https://github.com/iShape-Rust/i_shape |
| i_tree | 0.20.0 | MIT | https://github.com/iShape-Rust/iTree |
| image-webp | 0.2.4 | MIT OR Apache-2.0 | https://github.com/image-rs/image-webp |
| imagesize | 0.14.0 | MIT | https://github.com/Roughsketch/imagesize |
| js-sys | 0.3.107 | MIT OR Apache-2.0 | https://github.com/wasm-bindgen/wasm-bindgen/tree/master/crates/js-sys |
| krilla | 0.8.2 | MIT OR Apache-2.0 | https://github.com/LaurenzV/krilla |
| kurbo | 0.13.1 | Apache-2.0 OR MIT | https://github.com/linebender/kurbo |
| libm | 0.2.16 | MIT | https://github.com/rust-lang/compiler-builtins |
| multiversion_no_op | 1.0.0 | Apache-2.0 OR MIT | https://github.com/hsivonen/multiversion_no_op |
| pdf-writer | 0.15.0 | MIT OR Apache-2.0 | https://github.com/typst/pdf-writer |
| polycool | 0.4.0 | MIT OR Apache-2.0 | https://github.com/linebender/kurbo |
| quick-error | 2.0.1 | MIT/Apache-2.0 | http://github.com/tailhook/quick-error |
| read-fonts | 0.39.2 | MIT OR Apache-2.0 | https://github.com/googlefonts/fontations |
| rustversion | 1.0.23 | MIT OR Apache-2.0 | https://github.com/dtolnay/rustversion |
| rustybuzz | 0.20.1 | MIT | https://github.com/harfbuzz/rustybuzz |
| ryu | 1.0.23 | Apache-2.0 OR BSL-1.0 | https://github.com/dtolnay/ryu |
| serde-wasm-bindgen | 0.6.5 | MIT | https://github.com/RReverser/serde-wasm-bindgen |
| skrifa | 0.42.1 | MIT OR Apache-2.0 | https://github.com/googlefonts/fontations |
| slab | 0.4.12 | MIT | https://github.com/tokio-rs/slab |
| smallstr | 0.3.1 | MIT OR Apache-2.0 | https://github.com/murarth/smallstr |
| strict-num | 0.1.1 | MIT | https://github.com/RazrFalcon/strict-num |
| subsetter | 0.2.6 | MIT OR Apache-2.0 | https://github.com/typst/subsetter |
| tiny-skia-path | 0.12.0 | BSD-3-Clause | https://github.com/linebender/tiny-skia/tree/master/path |
| ttf-parser | 0.25.1 | MIT OR Apache-2.0 | https://github.com/harfbuzz/ttf-parser |
| typed-path | 0.13.0 | MIT OR Apache-2.0 | https://github.com/chipsenkbeil/typed-path |
| unicode-bidi-mirroring | 0.4.0 | MIT/Apache-2.0 | https://github.com/RazrFalcon/unicode-bidi-mirroring |
| unicode-ccc | 0.4.0 | MIT/Apache-2.0 | https://github.com/RazrFalcon/unicode-ccc |
| unicode-properties | 0.1.5 | (MIT OR Apache-2.0) AND Unicode-3.0 | https://github.com/unicode-rs/unicode-properties |
| unicode-script | 0.5.9 | MIT OR Apache-2.0 | https://github.com/unicode-rs/unicode-script |
| wasm-bindgen | 0.2.130 | MIT OR Apache-2.0 | https://github.com/wasm-bindgen/wasm-bindgen |
| wasm-bindgen-macro | 0.2.130 | MIT OR Apache-2.0 | https://github.com/wasm-bindgen/wasm-bindgen/tree/master/crates/macro |
| wasm-bindgen-macro-support | 0.2.130 | MIT OR Apache-2.0 | https://github.com/wasm-bindgen/wasm-bindgen/tree/main/crates/macro-support |
| wasm-bindgen-shared | 0.2.130 | MIT OR Apache-2.0 | https://github.com/wasm-bindgen/wasm-bindgen/tree/master/crates/shared |
| weezl | 0.1.12 | MIT OR Apache-2.0 | https://github.com/image-rs/weezl |
| write-fonts | 0.48.1 | MIT OR Apache-2.0 | https://github.com/googlefonts/fontations |
| xmp-writer | 0.3.3 | MIT OR Apache-2.0 | https://github.com/typst/xmp-writer |
| yrs | 0.28.2 | MIT | https://github.com/y-crdt/y-crdt/ |
| zeroize | 1.9.1 | Apache-2.0 OR MIT | https://github.com/RustCrypto/utils |
| zeroize_derive | 1.5.0 | Apache-2.0 OR MIT | https://github.com/RustCrypto/utils |
| zip | 9.6.0 | MIT | https://github.com/zip-rs/zip2 |
| zopfli | 0.8.4 | Apache-2.0 | https://github.com/zopfli-rs/zopfli |
| zune-core | 0.5.3 | MIT OR Apache-2.0 OR Zlib | https://github.com/etemesi254/zune-image |
| zune-jpeg | 0.5.15 | MIT OR Apache-2.0 OR Zlib | https://github.com/etemesi254/zune-image/tree/dev/crates/zune-jpeg |

## Web (npm, 22 paquets relevés)

Les neuf dépendances directes de `apps/web/package.json` : `@tauri-apps/api`, `@tauri-apps/plugin-dialog`, `@tauri-apps/plugin-fs`, `fflate`, `pdf-lib`, `pdfjs-dist`, `roughjs`, `solid-js`, `three` (neuf), plus leurs dépendances de production. Les deux paquets `@napi-rs/*` sont une dépendance optionnelle de `pdfjs-dist` réservée à Node : le code web ne les importe pas (`grep napi apps/web/src` vide), vite ne les groupe donc pas ; ils sont listés par prudence, marqués « non livré ».

| nom | version | licence SPDX | dépôt | remarque |
|---|---|---|---|---|
| @napi-rs/canvas | 1.1.1 | MIT | https://github.com/Brooooooklyn/canvas | non livré (optionnel Node) |
| @napi-rs/canvas-linux-x64-gnu | 1.1.1 | MIT | https://github.com/Brooooooklyn/canvas | non livré (optionnel Node) |
| @pdf-lib/standard-fonts | 1.0.0 | MIT | https://github.com/Hopding/standard-fonts |  |
| @pdf-lib/upng | 1.0.1 | MIT | https://github.com/Hopding/upng |  |
| @tauri-apps/api | 2.12.5 | Apache-2.0 OR MIT | https://github.com/tauri-apps/tauri |  |
| @tauri-apps/plugin-dialog | 2.8.4 | MIT OR Apache-2.0 | https://github.com/tauri-apps/plugins-workspace |  |
| @tauri-apps/plugin-fs | 2.7.1 | MIT OR Apache-2.0 | https://github.com/tauri-apps/plugins-workspace |  |
| csstype | 3.2.4 | MIT | https://github.com/frenic/csstype |  |
| fflate | 0.8.3 | MIT | https://github.com/101arrowz/fflate |  |
| hachure-fill | 0.5.2 | MIT | https://github.com/pshihn/hachure-fill |  |
| pako | 1.0.11 | (MIT AND Zlib) | nodeca/pako |  |
| path-data-parser | 0.1.0 | MIT | https://github.com/pshihn/path-data-parser |  |
| pdf-lib | 1.17.1 | MIT | https://github.com/Hopding/pdf-lib |  |
| pdfjs-dist | 6.5.438 | Apache-2.0 | https://github.com/mozilla/pdf.js |  |
| points-on-curve | 0.2.0 | MIT | https://github.com/pshihn/bezier-points |  |
| points-on-path | 0.2.1 | MIT | https://github.com/pshihn/points-on-path |  |
| roughjs | 4.6.6 | MIT | https://github.com/pshihn/rough |  |
| seroval | 1.6.12 | MIT | https://github.com/lxsmnsyc/seroval |  |
| seroval-plugins | 1.6.12 | MIT | https://github.com/lxsmnsyc/seroval |  |
| solid-js | 1.9.20 | MIT | https://github.com/solidjs/solid |  |
| three | 0.187.0 | MIT | https://github.com/mrdoob/three.js |  |
| tslib | 1.14.1 | 0BSD | https://github.com/Microsoft/tslib |  |

## Polices (`apps/web/public/fonts`, copiées par `bundle.resources`)

`"resources": { "../../web/public/fonts/": "fonts/" }` copie le dossier entier, donc les `OFL.txt` de chaque famille (fichiers suivis par git : 5 sur 5). Elles sont aussi dans `dist` par la copie de `public/` de vite.

| famille | version | licence SPDX | source |
|---|---|---|---|
| Caladea | git:336a529 | OFL-1.1 | https://raw.githubusercontent.com/huertatipografica/Caladea (4 fichiers) |
| Carlito | git:605c9f2 | OFL-1.1 | https://raw.githubusercontent.com/google/fonts (4 fichiers) |
| Comic Relief | 1.300 | OFL-1.1 | https://github.com/loudifier/Comic-Relief (2 fichiers) |
| Gelasio | git:7ab20e7 | OFL-1.1 | https://raw.githubusercontent.com/SorkinType/Gelasio (4 fichiers) |
| Liberation Mono | 2.1.5 | OFL-1.1 | https://github.com/liberationfonts/liberation-fonts (4 fichiers) |
| Liberation Sans | 2.1.5 | OFL-1.1 | https://github.com/liberationfonts/liberation-fonts (4 fichiers) |
| Liberation Serif | 2.1.5 | OFL-1.1 | https://github.com/liberationfonts/liberation-fonts (4 fichiers) |

Titulaires, lus en tête de chaque `OFL.txt` :

- caladea : Copyright 2012 The Caladea Project Authors (https://github.com/huertatipografica/Caladea) /  / This Font Software is licensed under the SIL Open Font License, Version 1.1. / This license is copied below, and is also available with a FAQ at: / http://scripts.sil.org/OFL
- carlito : Copyright 2013 The Carlito Project Authors (https://github.com/googlefonts/carlito), with Reserved Font Name "Carlito" /  /  / This Font Software is licensed under the SIL Open Font License, Version 1.1. / This license is copied below, and is also available with a FAQ at:
- comic-relief : Copyright 2013 The Comic Relief Project Authors (https://github.com/loudifier/Comic-Relief) /  / This Font Software is licensed under the SIL Open Font License, Version 1.1. / This license is copied below, and is also available with a FAQ at: / http://scripts.sil.org/OFL
- gelasio : Copyright 2022 The Gelasio Project Authors (https://github.com/SorkinType/Gelasio) /  / This Font Software is licensed under the SIL Open Font License, Version 1.1. / This license is copied below, and is also available with a FAQ at: / https://openfontlicense.org
- liberation : Digitized data copyright (c) 2010 Google Corporation / 	with Reserved Font Arimo, Tinos and Cousine. / Copyright (c) 2012 Red Hat, Inc. / 	with Reserved Font Name Liberation. / 

### Ressources de `pdfjs-dist` 6.5.438 copiées dans `dist/pdfjs/`

`vite.config.ts` (`pdfjsAssets`) copie `cmaps`, `standard_fonts` et `wasm` hors `quickjs*` et `LICENSE_*QUICKJS` ; les fichiers `LICENSE*` de ces dossiers sont donc copiés avec eux (le filtre `SKIPPED` n'exclut que ceux de quickjs) : à confirmer sur un `dist` réel.

| ressource | licence | fichier de licence (dans `pdfjs-dist`) |
|---|---|---|
| cmaps (Adobe) | BSD-3-Clause | `cmaps/LICENSE` |
| standard_fonts : polices Foxit (`Foxit*.pfb`) | BSD-3-Clause (PDFium Authors) | `standard_fonts/LICENSE_FOXIT` |
| standard_fonts : `LiberationSans-*.ttf` | GPL-2.0 avec exceptions Liberation (Red Hat) | `standard_fonts/LICENSE_LIBERATION` |
| wasm : `jbig2.wasm` | Apache-2.0 (Mozilla Foundation, code PDFium) | `wasm/LICENSE_JBIG2`, `wasm/LICENSE_PDFJS_JBIG2` |
| wasm : `openjpeg.wasm` | BSD-2-Clause (UCL et autres ; Mozilla Foundation) | `wasm/LICENSE_OPENJPEG`, `wasm/LICENSE_PDFJS_OPENJPEG` |
| wasm : `qcms_bg.wasm` | MIT (Mozilla, Marti Maria) | `wasm/LICENSE_QCMS`, `wasm/LICENSE_PDFJS_QCMS` |

## Images

`apps/web/public/backgrounds/photos` (43 fichiers, dans `dist`) : toutes sous CC0-1.0 selon `apps/web/backgrounds/SOURCES.json` (43 entrées `"licence": "CC0-1.0"`), pas d'attribution exigée.

## Licences à signaler

### (a) Licences qui interdisent ou restreignent la redistribution : aucune dans les crates et les paquets npm

Preuves (commandes rejouables après les relevés `cargo metadata` et `pnpm licenses` ci-dessus) :

- Parcours du graphe des 331 crates tiers (coque et Wasm) : le champ `license` est renseigné pour chacun (0 vide) et aucune expression ne contient GPL, LGPL, AGPL, SSPL, BUSL ni licence propriétaire (recherche `/GPL|SSPL|BUSL|proprietary/i` : 0 résultat). Aucune expression `WITH` : `target-lexicon` (Apache-2.0 WITH LLVM-exception, exception de `licences-acceptees.json`) n'est donc pas livré.
- npm : `pnpm licenses list --prod --json` donne six expressions, toutes permissives : MIT, Apache-2.0 OR MIT, MIT OR Apache-2.0, (MIT AND Zlib), Apache-2.0, 0BSD ; recherche `/CC-BY|GPL/i` : 0 résultat. `caniuse-lite` (CC-BY-4.0, exception de `licences-acceptees.json`) n'apparaît pas dans `pnpm licenses list --prod` (0 ligne) : c'est une dépendance de développement (browserslist), absente de `dist`.
- `node scripts/controle-licences.mjs` : « 594 crates, 149 paquets npm contrôlés, 3 exception(s) », code 0 (ce contrôle inclut le développement).

Expressions de licence des crates livrés (coque et Wasm réunis, 331 crates) :

| expression SPDX | crates |
|---|---|
| MIT OR Apache-2.0 | 158 |
| MIT | 65 |
| Apache-2.0 OR MIT | 36 |
| Unicode-3.0 | 18 |
| Unlicense OR MIT | 9 |
| MIT/Apache-2.0 | 7 |
| MPL-2.0 | 5 |
| MIT OR Apache-2.0 OR Zlib | 4 |
| Zlib OR Apache-2.0 OR MIT | 3 |
| BSD-3-Clause | 3 |
| Apache-2.0 | 3 |
| (MIT OR Apache-2.0) AND Unicode-3.0 | 2 |
| Unlicense/MIT | 2 |
| CC0-1.0 OR MIT-0 OR Apache-2.0 | 2 |
| Zlib | 2 |
| MIT OR Zlib OR Apache-2.0 | 2 |
| BSD-3-Clause OR Apache-2.0 | 2 |
| Apache-2.0 / MIT | 1 |
| BSD-3-Clause AND MIT | 1 |
| BSD-3-Clause/MIT | 1 |
| Apache-2.0 AND MIT | 1 |
| 0BSD OR MIT OR Apache-2.0 | 1 |
| (Apache-2.0 OR MIT) AND BSD-3-Clause | 1 |
| BSD-2-Clause | 1 |
| Apache-2.0 OR BSL-1.0 | 1 |

### (b) Licences qui exigent un texte joint ou une mention

- **MIT, BSD, ISC, Zlib, 0BSD, Unicode-3.0, Apache-2.0** : le texte et la mention de copyright accompagnent toute redistribution, y compris binaire. Textes plus bas ; titulaires dans « Titulaires du copyright ».
- **MPL-2.0** (fichiers sous licence faible, copyleft au niveau du fichier) : 5 crates, `selectors` 0.38.0, `cssparser` 0.37.0, `dtoa-short` 0.3.5, `cssparser-macros` 0.7.1, `option-ext` 0.2.0. Aucune modification de leur code n'a été relevée (dépendances du registre, versions inchangées) ; il suffit de joindre le texte (plus bas) et d'indiquer où trouver leur source : https://crates.io/crates/<nom>/<version> (dépôts dans les tableaux). `selectors` n'a pas de fichier de licence dans le paquet : texte du dépôt servo/stylo.
- **Apache-2.0** : un seul fichier NOTICE parmi les crates (`find ~/.cargo/registry/src/*/ -maxdepth 2 -iname 'NOTICE*'` sur les 331 dossiers) : `subsetter` 0.2.6, recopié dans « Textes particuliers ». Côté npm : aucun NOTICE dans `pdfjs-dist`, `@tauri-apps/api`, `@tauri-apps/plugin-*` (`ls` des dossiers : LICENSE seulement). Les crates et paquets Apache-2.0 ne sont pas modifiés par nous.
- **OFL-1.1** : les 5 dossiers de polices portent leur `OFL.txt`, copié avec les polices par `bundle.resources` (dossier entier). Conditions OFL : texte et copyright joints à chaque copie, polices non vendues seules, Reserved Font Name non réutilisé pour une version modifiée (`Carlito`, `Liberation` sont réservés : aucune modification relevée, les fichiers sont copiés tels quels, sha256 dans `apps/web/fonts/SOURCES.json`).
- **Unicode-3.0** : 20 crates (`icu_collections` 2.4.0, `icu_locale_core` 2.4.0, `icu_normalizer_data` 2.4.0, `icu_normalizer` 2.4.0, `icu_properties_data` 2.4.0, `icu_properties` 2.4.0, `icu_provider` 2.4.0, `litemap` 0.8.3, `potential_utf` 0.1.6, `tinystr` 0.8.5, `unicode-ident` 1.0.27, `unicode-properties` 0.1.5, `writeable` 0.6.4, `yoke-derive` 0.8.4, `yoke` 0.8.4, `zerofrom-derive` 0.1.8, `zerofrom` 0.1.8, `zerotrie` 0.2.5, `zerovec-derive` 0.11.7, `zerovec` 0.11.9), texte plus bas ; la mention du copyright de Unicode, Inc. est dans le texte.
- **BSD** (BSD-2 et BSD-3 seuls ou combinés) : `adler2` 2.0.1, `alloc-no-stdlib` 3.0.0, `alloc-stdlib` 0.3.0, `arrayref` 0.3.9, `brotli-decompressor` 6.3.2, `brotli` 9.1.3, `encoding_rs` 0.8.44, `moxcms` 0.8.1, `pxfm` 0.1.30, `tiny-skia-path` 0.12.0. Mention du copyright et de la clause de non-promotion (BSD-3) à joindre, textes plus bas. S'y ajoutent, côté pdf.js, les polices Foxit et cmaps Adobe (BSD-3), openjpeg (BSD-2).
- **CC-BY-4.0** : `caniuse-lite` seulement, non livré (voir (a)). Aucun autre composant CC-BY.
- **CC0-1.0, Unlicense, MIT-0, BSL-1.0** : sans obligation de texte pour CC0, Unlicense et MIT-0 ; BSL-1.0 (`ryu`, au choix avec Apache-2.0) n'exige pas le texte en binaire. Textes joints quand même.

### (c) Cas particulier : Liberation Sans 1.x dans pdf.js

`apps/web/node_modules/pdfjs-dist/standard_fonts/` contient `LiberationSans-{Regular,Bold,Italic,BoldItalic}.ttf` avec `LICENSE_LIBERATION` : « GNU General Public License v.2 with the exceptions set forth below » (Red Hat). Ces fichiers sont copiés dans `dist/pdfjs/standard_fonts/` par `pdfjsAssets`. Ce n'est pas la même licence que les Liberation 2.1.5 du dossier `public/fonts/liberation` (OFL-1.1). L'exception (a) couvre l'incorporation dans un document ; l'exception (b) vise les produits physiques. Pour un logiciel distribué, l'obligation GPL (offre du source des polices, texte joint) s'applique aux polices elles-mêmes, pas à l'application. À faire valider ; piste pour l'écarter : ne pas copier les `LiberationSans-*.ttf` de pdf.js (les polices OFL du projet les remplacent) ou les remplacer par les 2.1.5.

### (d) Non vérifié

- `dist` n'a pas pu être construit sur la VM (`vite build` échoue : le module `wasm-formats/roomboard_formats_wasm` n'est pas généré, wasm-bindgen absent). La liste npm est celle de `pnpm licenses list --prod` (inclut tout le graphe de production, pas seulement ce qui est effectivement groupé).
- Mode de liaison du chargeur WebView2 : `webview2-com-sys` 0.39.1 embarque `WebView2Loader.dll`, `WebView2Loader.dll.lib` et `WebView2LoaderStatic.lib` de Microsoft (sous licence du SDK WebView2, de type BSD-3 ; aucun fichier de licence dans le crate). Si le chargeur est lié statiquement dans le binaire, sa mention est à ajouter ; non vérifié sans build Windows.
- Le build Windows n'a pas été exécuté : la liste vient du graphe `cargo metadata` filtré sur la cible, pas du binaire ni de l'installeur.

## Titulaires du copyright

Lignes « Copyright » relevées dans les fichiers de licence de chaque crate (`~/.cargo/registry/src/*/<crate>-<version>/`) ; « - » : aucune ligne (licence Apache ou texte sans titulaire nommé : voir les dépôts).

### Crates

| crate | titulaires |
|---|---|
| adler2 2.0.1 | Copyright (C) Jonas Schievink <jonasschievink@gmail.com> ; (c) You must retain, in the Source form of any Derivative Works |
| aho-corasick 1.1.5 | Copyright (c) 2015 Andrew Gallant |
| alloc-no-stdlib 3.0.0 | Copyright (c) 2016 Dropbox, Inc. |
| alloc-stdlib 0.3.0 | - |
| anyhow 1.0.104 | (c) You must retain, in the Source form of any Derivative Works |
| arc-swap 1.9.5 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2017 arc-swap developers |
| arrayref 0.3.9 | Copyright (c) 2015 David Roundy <roundyd@physics.oregonstate.edu> |
| arrayvec 0.7.8 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) Ulrik Sverdrup "bluss" 2015-2023 |
| async-lock 3.5.0 | (c) You must retain, in the Source form of any Derivative Works |
| async-trait 0.1.92 | (c) You must retain, in the Source form of any Derivative Works |
| atoi_simd 0.18.1 | (c) You must retain, in the Source form of any Derivative Works ; Copyright 2022-NOW Dmitry Rodionov ; Copyright (c) 2022 Dmitry Rodionov |
| autocfg 1.5.1 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2018 Josh Stone |
| base64 0.22.1 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2015 Alice Maz |
| base64 0.23.1 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2025 Alice Maz, Marshall Pierce |
| bit-set 0.8.0 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2023 The Rust Project Developers |
| bit-vec 0.8.0 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2023 The Rust Project Developers |
| bitflags 2.13.2 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2014 The Rust Project Developers |
| block-buffer 0.10.4 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2018-2019 The RustCrypto Project Developers |
| brotli 9.1.3 | Copyright (c) 2016 Dropbox, Inc. ; Copyright (c) 2009, 2010, 2013-2016 by the Brotli Authors. |
| brotli-decompressor 6.3.2 | Copyright (c) 2016 Dropbox, Inc. |
| bs58 0.5.1 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2016 The roaring-rs developers. |
| bumpalo 3.20.4 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2019 Nick Fitzgerald |
| bytemuck 1.25.2 | Copyright (c) 2019 Daniel "Lokathor" Gee. |
| bytemuck_derive 1.12.1 | Copyright (c) 2019 Daniel "Lokathor" Gee. |
| byteorder 1.5.0 | Copyright (c) 2015 Andrew Gallant |
| byteorder-lite 0.1.0 | Copyright (c) 2015 Andrew Gallant |
| bytes 1.12.1 | Copyright (c) 2018 Carl Lerche |
| calamine 0.38.0 | Copyright (c) 2016 Johann Tuffe |
| camino 1.2.6 | (c) You must retain, in the Source form of any Derivative Works |
| cargo_metadata 0.19.2 | - |
| cargo_toml 1.0.1 | © Kornel Lesiński ; (c) You must retain, in the Source form of any Derivative Works |
| cargo-platform 0.1.9 | (c) You must retain, in the Source form of any Derivative Works |
| cc 1.11.2 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2014 Alex Crichton |
| cfb 0.14.0 | Copyright (c) 2017 Matthew D. Steele |
| cfg-if 1.0.5 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2014 Alex Crichton |
| chrono 0.4.45 | Copyright (c) 2014, Kang Seonghoon. ; (c) You must retain, in the Source form of any Derivative Works |
| codepage 0.1.3 | (c) You must retain, in the Source form of any Derivative Works ; Copyright Mozilla Foundation |
| color_quant 1.1.0 | Copyright (c) 2016 PistonDevelopers |
| constant_time_eq 0.6.1 | (c) You must retain, in the Source form of any Derivative Works |
| cookie 0.18.3 | (c) You must retain, in the Source form of any Derivative Works ; Copyright 2017 Sergio Benitez ; Copyright 2014 Alex Chricton ; Copyright (c) 2017 Sergio Benitez ; Copyright (c) 2014 Alex Crichton |
| core_maths 0.1.1 | Copyright (c) 2024 Robert Bastian |
| cpufeatures 0.2.17 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2020-2025 The RustCrypto Project Developers |
| crc32fast 1.5.5 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2018 Sam Rijs, Alex Crichton and contributors |
| crossbeam-channel 0.5.17 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2019 The Crossbeam Project Developers ; COPYRIGHT AND/OR OTHER APPLICABLE LAW. ANY USE OF THE WORK OTHER THAN AS ; copyright protection under copyright law or other applicable laws. ; Copyright (c) 2009 The Go Authors. All rights reserved. |
| crossbeam-utils 0.8.23 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2019 The Crossbeam Project Developers |
| crypto-common 0.1.7 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2021 RustCrypto Developers |
| cssparser 0.37.0 | (c) under Patent Claims infringed by Covered Software in the absence of |
| cssparser-macros 0.7.1 | (c) under Patent Claims infringed by Covered Software in the absence of |
| ctor 1.0.14 | (c) You must retain, in the Source form of any Derivative Works |
| darling 0.24.1 | Copyright (c) 2017 Ted Driggs |
| darling_core 0.24.1 | Copyright (c) 2017 Ted Driggs |
| darling_macro 0.24.1 | Copyright (c) 2017 Ted Driggs |
| dashmap 6.2.1 | Copyright (c) 2019 Acrimon |
| debug_unsafe 0.1.4 | (c) You must retain, in the Source form of any Derivative Works ; Copyright 2025-NOW Dmitry Rodionov ; Copyright (c) 2025 Dmitry Rodionov |
| deranged 0.5.9 | (c) You must retain, in the Source form of any Derivative Works ; Copyright 2024 Jacob Pratt et al. ; Copyright (c) 2024 Jacob Pratt et al. |
| derive_more 2.1.1 | Copyright (c) 2016 Jelte Fennema |
| derive_more-impl 2.1.1 | Copyright (c) 2016 Jelte Fennema |
| digest 0.10.7 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2017 Artyom Pavlov |
| dirs 7.0.0 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2018-2019 dirs-rs contributors |
| dirs-sys 0.5.0 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2018-2019 dirs-rs contributors |
| displaydoc 0.2.7 | (c) You must retain, in the Source form of any Derivative Works |
| dom_query 0.28.0 | Copyright (c) 2023 Mykola Humanov |
| dpi 0.1.2 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2018 Jorge Aparicio ; copyright: ; Copyright © 2005-2020 Rich Felker, et al. ; Copyright © 1993,2004 Sun Microsystems or ; Copyright © 2003-2011 David Schultz or ; Copyright © 2003-2009 Steven G. Kargl or ; Copyright © 2003-2009 Bruce D. Evans or ; Copyright © 2008 Stephen L. Moshier or ; Copyright © 2017-2018 Arm Limited |
| dtoa 1.0.11 | (c) You must retain, in the Source form of any Derivative Works |
| dtoa-short 0.3.5 | (c) under Patent Claims infringed by Covered Software in the absence of |
| dunce 1.0.5 | - |
| dyn-clone 1.0.20 | (c) You must retain, in the Source form of any Derivative Works |
| embed-resource 3.0.12 | Copyright (c) 2017 nabijaczleweli |
| encoding_rs 0.8.44 | (c) You must retain, in the Source form of any Derivative Works ; Copyright Mozilla Foundation ; Copyright © WHATWG (Apple, Google, Mozilla, Microsoft). |
| equivalent 1.0.3 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2016--2023 |
| erased-serde 0.4.11 | (c) You must retain, in the Source form of any Derivative Works |
| euclid 0.22.14 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2012-2013 Mozilla Foundation |
| event-listener 5.4.2 | (c) You must retain, in the Source form of any Derivative Works |
| event-listener-strategy 0.5.4 | (c) You must retain, in the Source form of any Derivative Works |
| fast-float2 0.2.4 | (c) You must retain, in the Source form of any Derivative Works ; Copyright 2021 Ivan Smirnov |
| fastrand 2.5.0 | (c) You must retain, in the Source form of any Derivative Works |
| fdeflate 0.3.7 | (c) You must retain, in the Source form of any Derivative Works |
| find-msvc-tools 0.1.15 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2014 Alex Crichton |
| flate2 1.1.11 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2014-2026 Alex Crichton |
| float-cmp 0.9.0 | Copyright (c) 2014-2020 Optimal Computing (NZ) Ltd |
| fnv 1.0.7 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2017 Contributors |
| foldhash 0.2.0 | Copyright (c) 2024 Orson Peters |
| font-types 0.11.3 | Copyright 2019 Colin Rothfels ; Copyright (c) 2019 Colin Rothfels |
| form_urlencoded 1.2.3 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2013-2016 The rust-url developers |
| freedraw 1.0.4 | Copyright (c) 2021 Stephen Ruiz Ltd ; Copyright (c) 2025 Ducflair |
| futures-core 0.3.34 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2016 Alex Crichton ; Copyright (c) 2017 The Tokio Authors |
| futures-io 0.3.34 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2016 Alex Crichton ; Copyright (c) 2017 The Tokio Authors |
| futures-macro 0.3.34 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2016 Alex Crichton ; Copyright (c) 2017 The Tokio Authors |
| futures-task 0.3.34 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2016 Alex Crichton ; Copyright (c) 2017 The Tokio Authors |
| futures-util 0.3.34 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2016 Alex Crichton ; Copyright (c) 2017 The Tokio Authors |
| generic-array 0.14.7 | Copyright (c) 2015 Bartłomiej Kamiński |
| getrandom 0.3.4 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2018-2025 The rust-random Project Developers ; Copyright (c) 2014 The Rust Project Developers |
| getrandom 0.4.3 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2018-2026 The rust-random Project Developers ; Copyright (c) 2014 The Rust Project Developers |
| gif 0.14.2 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2015 nwin |
| glob 0.3.4 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2014 The Rust Project Developers |
| hashbrown 0.12.3 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2016 Amanieu d'Antras |
| hashbrown 0.14.5 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2016 Amanieu d'Antras |
| hashbrown 0.17.1 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2016 Amanieu d'Antras |
| heck 0.5.0 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2015 The Rust Project Developers |
| hex 0.4.3 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2013-2014 The Rust Project Developers. ; Copyright (c) 2015-2020 The rust-hex Developers |
| html5ever 0.39.0 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2014 The html5ever Project Developers |
| http 1.5.0 | (c) You must retain, in the Source form of any Derivative Works ; Copyright 2017 http-rs authors ; Copyright (c) 2017 http-rs authors |
| i_float 5.0.0 | Copyright (c) 2023 iShape-Rust |
| i_key_sort 0.12.0 | - |
| i_overlay 9.2.0 | - |
| i_shape 5.0.0 | Copyright (c) 2023 iShape-Rust |
| i_tree 0.20.0 | Copyright (c) 2024 iShape-Rust |
| ico 0.6.0 | Copyright (c) 2018 Matthew D. Steele |
| icu_collections 2.4.0 | Copyright © 2020-2024 Unicode, Inc. |
| icu_locale_core 2.4.0 | Copyright © 2020-2024 Unicode, Inc. |
| icu_normalizer 2.4.0 | Copyright © 2020-2024 Unicode, Inc. |
| icu_normalizer_data 2.4.0 | Copyright © 2020-2024 Unicode, Inc. |
| icu_properties 2.4.0 | Copyright © 2020-2024 Unicode, Inc. |
| icu_properties_data 2.4.0 | Copyright © 2020-2024 Unicode, Inc. |
| icu_provider 2.4.0 | Copyright © 2020-2024 Unicode, Inc. |
| ident_case 1.0.1 | - |
| idna 1.1.0 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2013-2025 The rust-url developers |
| idna_adapter 1.2.2 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) The rust-url developers |
| image 0.25.10 | (c) You must retain, in the Source form of any Derivative Works |
| image-webp 0.2.4 | (c) You must retain, in the Source form of any Derivative Works |
| imagesize 0.14.0 | Copyright (c) 2017 Maiddog |
| indexmap 1.9.3 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2016--2017 |
| indexmap 2.14.2 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2016--2017 |
| infer 0.22.0 | Copyright (c) 2019 Bojan |
| itoa 1.0.19 | (c) You must retain, in the Source form of any Derivative Works |
| jiff 0.2.46 | Copyright (c) 2015 Andrew Gallant |
| jiff-core 0.1.8 | Copyright (c) 2015 Andrew Gallant |
| jiff-tzdb 0.1.10 | Copyright (c) 2015 Andrew Gallant |
| jiff-tzdb-platform 0.1.3 | Copyright (c) 2015 Andrew Gallant |
| js-sys 0.3.107 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2014 Alex Crichton |
| json-patch 4.2.0 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2017 Ivan Dubrov |
| jsonptr 0.7.1 | (c) You must retain, in the Source form of any Derivative Works ; Copyright 2024 Chance Dinkins ; Copyright (c) 2022 Chance Dinkins |
| keyboard-types 0.8.3 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2017 Pyfisch |
| krilla 0.8.2 | - |
| kurbo 0.13.1 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2018 Raph Levien |
| libc 0.2.191 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) The Rust Project Developers |
| libm 0.2.16 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2018 Jorge Aparicio ; copyright: ; Copyright © 2005-2020 Rich Felker, et al. ; Copyright © 1993,2004 Sun Microsystems or ; Copyright © 2003-2011 David Schultz or ; Copyright © 2003-2009 Steven G. Kargl or ; Copyright © 2003-2009 Bruce D. Evans or ; Copyright © 2008 Stephen L. Moshier or ; Copyright © 2017-2018 Arm Limited |
| litemap 0.8.3 | Copyright © 2020-2024 Unicode, Inc. |
| lock_api 0.4.14 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2016 The Rust Project Developers |
| log 0.4.35 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2014 The Rust Project Developers |
| markup5ever 0.39.0 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2014 The html5ever Project Developers |
| memchr 2.8.3 | Copyright (c) 2015 Andrew Gallant |
| mime 0.3.18 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2014 Sean McArthur |
| miniz_oxide 0.8.9 | Copyright 2013-2014 RAD Game Tools and Valve Software ; Copyright 2010-2014 Rich Geldreich and Tenacious Software LLC ; Copyright (c) 2017 Frommi ; Copyright (c) 2017-2024 oyvindln ; (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2020 Frommi |
| miniz_oxide 0.9.1 | Copyright 2013-2014 RAD Game Tools and Valve Software ; Copyright 2010-2014 Rich Geldreich and Tenacious Software LLC ; Copyright (c) 2017 Frommi ; Copyright (c) 2017-2024 oyvindln ; (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2020 Frommi |
| mio 1.2.5 | Copyright (c) 2014 Carl Lerche and other MIO contributors |
| moxcms 0.8.1 | (c) You must retain, in the Source form of any Derivative Works ; Copyright 2024 Radzivon Bartoshyk ; Copyright (c) Radzivon Bartoshyk. All rights reserved. |
| muda 0.20.0 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2022-2022 Tauri Programme within The Commons Conservancy |
| multiversion_no_op 1.0.0 | Copyright Mozilla Foundation ; (c) You must retain, in the Source form of any Derivative Works |
| new_debug_unreachable 1.0.6 | Copyright (c) 2015 Jonathan Reem |
| num-conv 0.2.2 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) Jacob Pratt |
| num-traits 0.2.19 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2014 The Rust Project Developers |
| once_cell 1.21.4 | (c) You must retain, in the Source form of any Derivative Works |
| open 5.4.5 | Copyright © `2015` `Sebastian Thiel` |
| option-ext 0.2.0 | (c) under Patent Claims infringed by Covered Software in the absence of |
| parking_lot 0.12.5 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2016 The Rust Project Developers |
| parking_lot_core 0.9.12 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2016 The Rust Project Developers |
| pdf-writer 0.15.0 | (c) You must retain, in the Source form of any Derivative Works |
| percent-encoding 2.3.2 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2013-2025 The rust-url developers |
| phf 0.13.1 | Copyright (c) 2014-2022 Steven Fackler, Yuki Okushi |
| phf_codegen 0.13.1 | Copyright (c) 2014-2022 Steven Fackler, Yuki Okushi |
| phf_generator 0.13.1 | Copyright (c) 2014-2022 Steven Fackler, Yuki Okushi |
| phf_macros 0.13.1 | Copyright (c) 2014-2022 Steven Fackler, Yuki Okushi |
| phf_shared 0.13.1 | Copyright (c) 2014-2022 Steven Fackler, Yuki Okushi |
| pin-project-lite 0.2.17 | (c) You must retain, in the Source form of any Derivative Works |
| plist 1.10.3 | Copyright (c) 2015 Edward Barnard |
| png 0.18.1 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2015 nwin |
| polycool 0.4.0 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2018 Raph Levien |
| potential_utf 0.1.6 | Copyright © 2020-2024 Unicode, Inc. |
| powerfmt 0.2.1 | (c) You must retain, in the Source form of any Derivative Works ; Copyright 2023 Jacob Pratt et al. ; Copyright (c) 2023 Jacob Pratt et al. |
| precomputed-hash 0.1.1 | Copyright (c) 2017 Emilio Cobos Álvarez |
| proc-macro2 1.0.107 | (c) You must retain, in the Source form of any Derivative Works |
| pxfm 0.1.30 | (c) You must retain, in the Source form of any Derivative Works ; Copyright 2024 Radzivon Bartoshyk ; Copyright (c) Radzivon Bartoshyk. All rights reserved. |
| quick-error 2.0.1 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2015 The quick-error Developers |
| quick-xml 0.42.0 | Copyright (c) 2016 Johann Tuffe |
| quote 1.0.47 | (c) You must retain, in the Source form of any Derivative Works |
| rand_core 0.10.1 | Copyrights in the Rand project are retained by their contributors. No ; copyright assignment is required to contribute to the Rand project. ; (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2018-2026 The Rand Project Developers |
| raw-window-handle 0.6.2 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2019 Osspial ; Copyright (c) 2020 Osspial |
| read-fonts 0.39.2 | Copyright 2019 Colin Rothfels ; Copyright (c) 2019 Colin Rothfels |
| ref-cast 1.0.27 | (c) You must retain, in the Source form of any Derivative Works |
| ref-cast-impl 1.0.27 | (c) You must retain, in the Source form of any Derivative Works |
| regex 1.13.1 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2014 The Rust Project Developers |
| regex-automata 0.4.18 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2014 The Rust Project Developers |
| regex-syntax 0.8.11 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2014 The Rust Project Developers |
| rfd 0.17.2 | Copyright (c) 2022 Bartłomiej Maryńczak |
| rustc_version 0.4.1 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2016 The Rust Project Developers |
| rustc-hash 2.1.3 | (c) You must retain, in the Source form of any Derivative Works |
| rustversion 1.0.23 | (c) You must retain, in the Source form of any Derivative Works |
| rustybuzz 0.20.1 | Copyright (c) HarfBuzz developers ; Copyright (c) 2020 Yevhenii Reizner |
| ryu 1.0.23 | (c) You must retain, in the Source form of any Derivative Works |
| same-file 1.0.6 | Copyright (c) 2017 Andrew Gallant |
| schemars 0.8.22 | Copyright (c) 2019 Graham Esau |
| schemars 0.9.0 | Copyright (c) 2019 Graham Esau |
| schemars 1.2.3 | Copyright (c) 2019 Graham Esau |
| schemars_derive 0.8.22 | Copyright (c) 2019 Graham Esau |
| scopeguard 1.2.0 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2016-2019 Ulrik Sverdrup "bluss" and scopeguard developers |
| selectors 0.38.0 | - |
| semver 1.0.28 | (c) You must retain, in the Source form of any Derivative Works |
| serde 1.0.229 | (c) You must retain, in the Source form of any Derivative Works |
| serde_core 1.0.229 | (c) You must retain, in the Source form of any Derivative Works |
| serde_derive 1.0.229 | (c) You must retain, in the Source form of any Derivative Works |
| serde_derive_internals 0.29.1 | (c) You must retain, in the Source form of any Derivative Works |
| serde_json 1.0.157 | (c) You must retain, in the Source form of any Derivative Works |
| serde_repr 0.1.21 | (c) You must retain, in the Source form of any Derivative Works |
| serde_spanned 1.1.3 | (c) You must retain, in the Source form of any Derivative Works ; Copyright Individual contributors ; Copyright (c) Individual contributors |
| serde_with 3.24.0 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2015 |
| serde_with_macros 3.24.0 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2015 |
| serde-untagged 0.1.9 | (c) You must retain, in the Source form of any Derivative Works |
| serde-wasm-bindgen 0.6.5 | Copyright (c) 2019 Cloudflare, Inc. |
| serialize-to-javascript 0.1.2 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2021 Chip Reed |
| serialize-to-javascript-impl 0.1.2 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2021 Chip Reed |
| servo_arc 0.4.3 | (c) You must retain, in the Source form of any Derivative Works |
| sha2 0.10.9 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2006-2009 Graydon Hoare ; Copyright (c) 2009-2013 Mozilla Foundation ; Copyright (c) 2016 Artyom Pavlov |
| shlex 2.0.1 | Copyright 2015 Nicholas Allegra (comex). ; Copyright (c) 2015 Nicholas Allegra (comex). |
| simd-adler32 0.3.10 | Copyright (c) [2021] [Marvin Countryman] |
| siphasher 1.0.4 | Copyright 2012-2016 The Rust Project Developers. ; Copyright 2016-2026 Frank Denis. ; (c) You must retain, in the Source form of any Derivative Works |
| skrifa 0.42.1 | Copyright 2019 Colin Rothfels ; Copyright (c) 2019 Colin Rothfels |
| slab 0.4.12 | Copyright (c) 2019 Carl Lerche |
| smallstr 0.3.1 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2018-2020 Murarth |
| smallvec 1.16.5 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2018 The Servo Project Developers |
| socket2 0.6.5 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2014 Alex Crichton |
| softbuffer 0.4.8 | (c) You must retain, in the Source form of any Derivative Works ; Copyright 2022 Kirill Chibisov |
| stable_deref_trait 1.2.1 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2017 Robert Grosse |
| static_vcruntime 3.0.0 | Copyright (c) 2021 Chris Denton. |
| strict-num 0.1.1 | Copyright (c) 2022 Yevhenii Reizner |
| string_cache 0.9.0 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2012-2013 Mozilla Foundation |
| string_cache_codegen 0.6.1 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2012-2013 Mozilla Foundation |
| strsim 0.11.1 | Copyright (c) 2015 Danny Guo ; Copyright (c) 2016 Titus Wormer <tituswormer@gmail.com> ; Copyright (c) 2018 Akash Kurdekar |
| subsetter 0.2.6 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2018 Yevhenii Reizner ; Copyright (c) 2017 Just van Rossum ; copyright statement(s). ; Copyright (c) 2003 by Bitstream, Inc. All Rights Reserved. Bitstream Vera is ; Copyright (c) 2006 by Tavmjong Bah. All Rights Reserved. |
| syn 2.0.119 | (c) You must retain, in the Source form of any Derivative Works |
| syn 3.0.10 | (c) You must retain, in the Source form of any Derivative Works |
| synstructure 0.14.0 | Copyright 2016 Nika Layzell |
| tao 0.37.2 | (c) You must retain, in the Source form of any Derivative Works |
| tauri 2.12.5 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2017 - Present Tauri Apps Contributors |
| tauri-build 2.7.4 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2017 - Present Tauri Apps Contributors |
| tauri-codegen 2.7.4 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2017 - Present Tauri Apps Contributors |
| tauri-macros 2.7.4 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2017 - Present Tauri Apps Contributors |
| tauri-plugin 2.7.4 | - |
| tauri-plugin-dialog 2.8.4 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2017 - Present Tauri Apps Contributors |
| tauri-plugin-fs 2.7.1 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2017 - Present Tauri Apps Contributors |
| tauri-runtime 2.12.2 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2017 - Present Tauri Apps Contributors |
| tauri-runtime-wry 2.12.3 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2017 - Present Tauri Apps Contributors |
| tauri-utils 2.10.4 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2017 - Present Tauri Apps Contributors |
| tauri-winres 0.3.7 | Copyright (c) 2023 - Present Tauri Apps Contributors ; Copyright (c) 2016 Max Resch |
| tendril 0.5.1 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2015 Keegan McAllister |
| thiserror 2.0.21 | (c) You must retain, in the Source form of any Derivative Works |
| thiserror-impl 2.0.21 | (c) You must retain, in the Source form of any Derivative Works |
| time 0.3.55 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) Jacob Pratt et al. |
| time-core 0.1.9 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) Jacob Pratt et al. |
| time-macros 0.2.32 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) Jacob Pratt et al. |
| tiny-skia-path 0.12.0 | Copyright (c) 2011 Google Inc. All rights reserved. ; Copyright (c) 2020 Yevhenii Reizner All rights reserved. |
| tinystr 0.8.5 | Copyright © 2020-2024 Unicode, Inc. |
| tinyvec 1.13.3 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2019 Daniel "Lokathor" Gee. |
| tokio 1.54.1 | Copyright (c) Tokio Contributors |
| toml 1.2.1+spec-1.1.0 | (c) You must retain, in the Source form of any Derivative Works ; Copyright Individual contributors ; Copyright (c) Individual contributors |
| toml_datetime 1.1.3+spec-1.1.0 | (c) You must retain, in the Source form of any Derivative Works ; Copyright Individual contributors ; Copyright (c) Individual contributors |
| toml_parser 1.1.5+spec-1.1.0 | (c) You must retain, in the Source form of any Derivative Works ; Copyright Individual contributors ; Copyright (c) Individual contributors |
| toml_writer 1.2.0+spec-1.1.0 | (c) You must retain, in the Source form of any Derivative Works ; Copyright Individual contributors ; Copyright (c) Individual contributors |
| tracing 0.1.44 | Copyright (c) 2019 Tokio Contributors |
| tracing-attributes 0.1.31 | Copyright (c) 2019 Tokio Contributors |
| tracing-core 0.1.36 | Copyright (c) 2019 Tokio Contributors |
| tray-icon 0.25.1 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2022-2022 Tauri Programme within The Commons Conservancy |
| ttf-parser 0.25.1 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2018 Yevhenii Reizner |
| typed-path 0.13.0 | (c) You must retain, in the Source form of any Derivative Works |
| typeid 1.0.3 | (c) You must retain, in the Source form of any Derivative Works |
| typenum 1.20.1 | (c) You must retain, in the Source form of any Derivative Works ; Copyright 2014 Paho Lurie-Gregg ; Copyright (c) 2014 Paho Lurie-Gregg |
| unicode-bidi-mirroring 0.4.0 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2020 Yevhenii Reizner |
| unicode-ccc 0.4.0 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2020 Yevhenii Reizner |
| unicode-ident 1.0.27 | (c) You must retain, in the Source form of any Derivative Works ; Copyright © 1991-2023 Unicode, Inc. |
| unicode-properties 0.1.5 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2015 The Rust Project Developers ; Copyright © 1991-2026 Unicode, Inc. |
| unicode-script 0.5.9 | (c) You must retain, in the Source form of any Derivative Works ; Copyright 2021 The Unicode-rs Developers ; Copyright (c) 2019 Manish Goregaokar |
| unicode-segmentation 1.13.3 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2015 The Rust Project Developers |
| url 2.5.9 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2013-2025 The rust-url developers |
| urlpattern 0.6.0 | Copyright (c) 2021 the Deno authors |
| utf_types 1.0.0 | Copyright Mozilla Foundation ; (c) You must retain, in the Source form of any Derivative Works |
| utf8_iter 1.1.0 | Copyright Mozilla Foundation ; (c) You must retain, in the Source form of any Derivative Works |
| uuid 1.29.2 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2014 The Rust Project Developers ; Copyright (c) 2018 Ashley Mannix, Christopher Armstrong, Dylan DPC, Hunar Roop Kahlon |
| version_check 0.9.5 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2017-2018 Sergio Benitez |
| vswhom 0.1.0 | Copyright (c) 2019 nabijaczleweli |
| vswhom-sys 0.1.3 | Copyright (c) 2019 nabijaczleweli |
| walkdir 2.5.0 | Copyright (c) 2015 Andrew Gallant |
| wasm-bindgen 0.2.130 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2014 Alex Crichton |
| wasm-bindgen-macro 0.2.130 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2014 Alex Crichton |
| wasm-bindgen-macro-support 0.2.130 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2014 Alex Crichton |
| wasm-bindgen-shared 0.2.130 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2014 Alex Crichton |
| web_atoms 0.2.6 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2014 The html5ever Project Developers |
| web-time 1.1.0 | (c) You must retain, in the Source form of any Derivative Works ; Copyright 2023 dAxpeDDa ; Copyright (c) 2023 dAxpeDDa |
| webview2-com 0.39.1 | - |
| webview2-com-macros 0.8.1 | - |
| webview2-com-sys 0.39.1 | - |
| weezl 0.1.12 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) HeroicKatora 2020 |
| widestring 1.2.1 | (c) You must retain, in the Source form of any Derivative Works |
| winapi-util 0.1.11 | Copyright (c) 2017 Andrew Gallant |
| window-vibrancy 0.8.1 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2020-2022 Tauri Programme within The Commons Conservancy |
| windows 0.62.2 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) Microsoft Corporation. |
| windows-collections 0.3.2 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) Microsoft Corporation. |
| windows-core 0.62.2 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) Microsoft Corporation. |
| windows-future 0.3.2 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) Microsoft Corporation. |
| windows-implement 0.60.2 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) Microsoft Corporation. |
| windows-interface 0.59.3 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) Microsoft Corporation. |
| windows-link 0.2.1 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) Microsoft Corporation. |
| windows-numerics 0.3.1 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) Microsoft Corporation. |
| windows-result 0.4.1 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) Microsoft Corporation. |
| windows-strings 0.5.1 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) Microsoft Corporation. |
| windows-sys 0.61.2 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) Microsoft Corporation. |
| windows-threading 0.2.1 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) Microsoft Corporation. |
| windows-version 0.1.7 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) Microsoft Corporation. |
| winnow 1.0.5 | - |
| winreg 0.56.0 | Copyright (c) 2015 Igor Shaula |
| write-fonts 0.48.1 | Copyright 2019 Colin Rothfels ; Copyright (c) 2019 Colin Rothfels |
| writeable 0.6.4 | Copyright © 2020-2024 Unicode, Inc. |
| wry 0.57.2 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2020-2023 Ngo Iok Ui & Tauri Programme within The Commons Conservancy |
| xcap 0.9.10 | (c) You must retain, in the Source form of any Derivative Works ; Copyright 2024 nashaofu |
| xmp-writer 0.3.3 | (c) You must retain, in the Source form of any Derivative Works |
| yoke 0.8.4 | Copyright © 2020-2024 Unicode, Inc. |
| yoke-derive 0.8.4 | Copyright © 2020-2024 Unicode, Inc. |
| yrs 0.28.2 | - |
| zerofrom 0.1.8 | Copyright © 2020-2024 Unicode, Inc. |
| zerofrom-derive 0.1.8 | Copyright © 2020-2024 Unicode, Inc. |
| zeroize 1.9.1 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2018-2026 The RustCrypto Project Developers |
| zeroize_derive 1.5.0 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) 2019-2026 The RustCrypto Project Developers |
| zerotrie 0.2.5 | Copyright © 2020-2024 Unicode, Inc. |
| zerovec 0.11.9 | Copyright © 2020-2024 Unicode, Inc. |
| zerovec-derive 0.11.7 | Copyright © 2020-2024 Unicode, Inc. |
| zip 9.6.0 | Copyright (c) 2014 Mathijs van de Nes |
| zlib-rs 0.6.8 | (C) 2024 Trifecta Tech Foundation |
| zmij 1.0.23 | - |
| zopfli 0.8.4 | (c) You must retain, in the Source form of any Derivative Works ; Copyright 2011 Google Inc. |
| zune-core 0.5.3 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) zune-image developers ; (C) zune-image developers |
| zune-jpeg 0.5.15 | (c) You must retain, in the Source form of any Derivative Works ; Copyright (c) zune-image developers ; (C) zune-image developers |

### Paquets npm livrés

- @pdf-lib/standard-fonts 1.0.0 : Copyright (c) 2018 Andrew Dillon
- @pdf-lib/upng 1.0.1 : Copyright (c) 2017 Photopea
- @tauri-apps/api 2.12.5 : Copyright (c) 2017 - Present Tauri Apps Contributors
- @tauri-apps/plugin-dialog 2.8.4 : The Tauri Programme in the Commons Conservancy (LICENSE.spdx : 2019-2022)
- @tauri-apps/plugin-fs 2.7.1 : The Tauri Programme in the Commons Conservancy (LICENSE.spdx : 2019-2022)
- csstype 3.2.4 : Copyright (c) 2017-2018 Fredrik Nicol
- fflate 0.8.3 : Copyright (c) 2026 Arjun Barrett
- hachure-fill 0.5.2 : Copyright (c) 2023 Preet Shihn
- pako 1.0.11 : Copyright (C) 2014-2017 by Vitaly Puzrin and Andrei Tuputcyn
- path-data-parser 0.1.0 : Copyright (c) 2020 Preet Shihn
- pdf-lib 1.17.1 : Copyright (c) 2019 Andrew Dillon
- pdfjs-dist 6.5.438 : -
- points-on-curve 0.2.0 : Copyright (c) 2020 Preet Shihn
- points-on-path 0.2.1 : Copyright (c) 2020 Preet
- roughjs 4.6.6 : Copyright (c) 2019 Preet Shihn
- seroval 1.6.12 : MIT License Copyright (c) 2025 Alexis Munsayac <alexis.munsayac@gmail.com>
- seroval-plugins 1.6.12 : MIT License Copyright (c) 2025 Alexis Munsayac <alexis.munsayac@gmail.com>
- solid-js 1.9.20 : Copyright (c) 2016-2025 Ryan Carniato
- three 0.187.0 : Copyright © 2010-2026 three.js authors
- tslib 1.14.1 : Copyright (c) Microsoft Corporation.

## Textes des licences

Chaque texte est donné une fois, tel que lu dans les sources locales. Les textes MIT et BSD des différents composants ne diffèrent que par la ligne de copyright (tableau ci-dessus) et la mise en forme, hors cas notés plus bas.

### MIT (modèle : `url` 2.5.9, `LICENSE-MIT`)

```text
Copyright (c) 2013-2025 The rust-url developers

Permission is hereby granted, free of charge, to any
person obtaining a copy of this software and associated
documentation files (the "Software"), to deal in the
Software without restriction, including without
limitation the rights to use, copy, modify, merge,
publish, distribute, sublicense, and/or sell copies of
the Software, and to permit persons to whom the Software
is furnished to do so, subject to the following
conditions:

The above copyright notice and this permission notice
shall be included in all copies or substantial portions
of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF
ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED
TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A
PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT
SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY
CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION
OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR
IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER
DEALINGS IN THE SOFTWARE.
```

### Apache-2.0 (modèle : `url` 2.5.9, `LICENSE-APACHE`)

```text
                              Apache License
                        Version 2.0, January 2004
                     http://www.apache.org/licenses/

TERMS AND CONDITIONS FOR USE, REPRODUCTION, AND DISTRIBUTION

1. Definitions.

   "License" shall mean the terms and conditions for use, reproduction,
   and distribution as defined by Sections 1 through 9 of this document.

   "Licensor" shall mean the copyright owner or entity authorized by
   the copyright owner that is granting the License.

   "Legal Entity" shall mean the union of the acting entity and all
   other entities that control, are controlled by, or are under common
   control with that entity. For the purposes of this definition,
   "control" means (i) the power, direct or indirect, to cause the
   direction or management of such entity, whether by contract or
   otherwise, or (ii) ownership of fifty percent (50%) or more of the
   outstanding shares, or (iii) beneficial ownership of such entity.

   "You" (or "Your") shall mean an individual or Legal Entity
   exercising permissions granted by this License.

   "Source" form shall mean the preferred form for making modifications,
   including but not limited to software source code, documentation
   source, and configuration files.

   "Object" form shall mean any form resulting from mechanical
   transformation or translation of a Source form, including but
   not limited to compiled object code, generated documentation,
   and conversions to other media types.

   "Work" shall mean the work of authorship, whether in Source or
   Object form, made available under the License, as indicated by a
   copyright notice that is included in or attached to the work
   (an example is provided in the Appendix below).

   "Derivative Works" shall mean any work, whether in Source or Object
   form, that is based on (or derived from) the Work and for which the
   editorial revisions, annotations, elaborations, or other modifications
   represent, as a whole, an original work of authorship. For the purposes
   of this License, Derivative Works shall not include works that remain
   separable from, or merely link (or bind by name) to the interfaces of,
   the Work and Derivative Works thereof.

   "Contribution" shall mean any work of authorship, including
   the original version of the Work and any modifications or additions
   to that Work or Derivative Works thereof, that is intentionally
   submitted to Licensor for inclusion in the Work by the copyright owner
   or by an individual or Legal Entity authorized to submit on behalf of
   the copyright owner. For the purposes of this definition, "submitted"
   means any form of electronic, verbal, or written communication sent
   to the Licensor or its representatives, including but not limited to
   communication on electronic mailing lists, source code control systems,
   and issue tracking systems that are managed by, or on behalf of, the
   Licensor for the purpose of discussing and improving the Work, but
   excluding communication that is conspicuously marked or otherwise
   designated in writing by the copyright owner as "Not a Contribution."

   "Contributor" shall mean Licensor and any individual or Legal Entity
   on behalf of whom a Contribution has been received by Licensor and
   subsequently incorporated within the Work.

2. Grant of Copyright License. Subject to the terms and conditions of
   this License, each Contributor hereby grants to You a perpetual,
   worldwide, non-exclusive, no-charge, royalty-free, irrevocable
   copyright license to reproduce, prepare Derivative Works of,
   publicly display, publicly perform, sublicense, and distribute the
   Work and such Derivative Works in Source or Object form.

3. Grant of Patent License. Subject to the terms and conditions of
   this License, each Contributor hereby grants to You a perpetual,
   worldwide, non-exclusive, no-charge, royalty-free, irrevocable
   (except as stated in this section) patent license to make, have made,
   use, offer to sell, sell, import, and otherwise transfer the Work,
   where such license applies only to those patent claims licensable
   by such Contributor that are necessarily infringed by their
   Contribution(s) alone or by combination of their Contribution(s)
   with the Work to which such Contribution(s) was submitted. If You
   institute patent litigation against any entity (including a
   cross-claim or counterclaim in a lawsuit) alleging that the Work
   or a Contribution incorporated within the Work constitutes direct
   or contributory patent infringement, then any patent licenses
   granted to You under this License for that Work shall terminate
   as of the date such litigation is filed.

4. Redistribution. You may reproduce and distribute copies of the
   Work or Derivative Works thereof in any medium, with or without
   modifications, and in Source or Object form, provided that You
   meet the following conditions:

   (a) You must give any other recipients of the Work or
       Derivative Works a copy of this License; and

   (b) You must cause any modified files to carry prominent notices
       stating that You changed the files; and

   (c) You must retain, in the Source form of any Derivative Works
       that You distribute, all copyright, patent, trademark, and
       attribution notices from the Source form of the Work,
       excluding those notices that do not pertain to any part of
       the Derivative Works; and

   (d) If the Work includes a "NOTICE" text file as part of its
       distribution, then any Derivative Works that You distribute must
       include a readable copy of the attribution notices contained
       within such NOTICE file, excluding those notices that do not
       pertain to any part of the Derivative Works, in at least one
       of the following places: within a NOTICE text file distributed
       as part of the Derivative Works; within the Source form or
       documentation, if provided along with the Derivative Works; or,
       within a display generated by the Derivative Works, if and
       wherever such third-party notices normally appear. The contents
       of the NOTICE file are for informational purposes only and
       do not modify the License. You may add Your own attribution
       notices within Derivative Works that You distribute, alongside
       or as an addendum to the NOTICE text from the Work, provided
       that such additional attribution notices cannot be construed
       as modifying the License.

   You may add Your own copyright statement to Your modifications and
   may provide additional or different license terms and conditions
   for use, reproduction, or distribution of Your modifications, or
   for any such Derivative Works as a whole, provided Your use,
   reproduction, and distribution of the Work otherwise complies with
   the conditions stated in this License.

5. Submission of Contributions. Unless You explicitly state otherwise,
   any Contribution intentionally submitted for inclusion in the Work
   by You to the Licensor shall be under the terms and conditions of
   this License, without any additional terms or conditions.
   Notwithstanding the above, nothing herein shall supersede or modify
   the terms of any separate license agreement you may have executed
   with Licensor regarding such Contributions.

6. Trademarks. This License does not grant permission to use the trade
   names, trademarks, service marks, or product names of the Licensor,
   except as required for reasonable and customary use in describing the
   origin of the Work and reproducing the content of the NOTICE file.

7. Disclaimer of Warranty. Unless required by applicable law or
   agreed to in writing, Licensor provides the Work (and each
   Contributor provides its Contributions) on an "AS IS" BASIS,
   WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or
   implied, including, without limitation, any warranties or conditions
   of TITLE, NON-INFRINGEMENT, MERCHANTABILITY, or FITNESS FOR A
   PARTICULAR PURPOSE. You are solely responsible for determining the
   appropriateness of using or redistributing the Work and assume any
   risks associated with Your exercise of permissions under this License.

8. Limitation of Liability. In no event and under no legal theory,
   whether in tort (including negligence), contract, or otherwise,
   unless required by applicable law (such as deliberate and grossly
   negligent acts) or agreed to in writing, shall any Contributor be
   liable to You for damages, including any direct, indirect, special,
   incidental, or consequential damages of any character arising as a
   result of this License or out of the use or inability to use the
   Work (including but not limited to damages for loss of goodwill,
   work stoppage, computer failure or malfunction, or any and all
   other commercial damages or losses), even if such Contributor
   has been advised of the possibility of such damages.

9. Accepting Warranty or Additional Liability. While redistributing
   the Work or Derivative Works thereof, You may choose to offer,
   and charge a fee for, acceptance of support, warranty, indemnity,
   or other liability obligations and/or rights consistent with this
   License. However, in accepting such obligations, You may act only
   on Your own behalf and on Your sole responsibility, not on behalf
   of any other Contributor, and only if You agree to indemnify,
   defend, and hold each Contributor harmless for any liability
   incurred by, or claims asserted against, such Contributor by reason
   of your accepting any such warranty or additional liability.

END OF TERMS AND CONDITIONS

APPENDIX: How to apply the Apache License to your work.

   To apply the Apache License to your work, attach the following
   boilerplate notice, with the fields enclosed by brackets "[]"
   replaced with your own identifying information. (Don't include
   the brackets!)  The text should be enclosed in the appropriate
   comment syntax for the file format. We also recommend that a
   file or class name and description of purpose be included on the
   same "printed page" as the copyright notice for easier
   identification within third-party archives.

Copyright [yyyy] [name of copyright owner]

Licensed under the Apache License, Version 2.0 (the "License");
you may not use this file except in compliance with the License.
You may obtain a copy of the License at

	http://www.apache.org/licenses/LICENSE-2.0

Unless required by applicable law or agreed to in writing, software
distributed under the License is distributed on an "AS IS" BASIS,
WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
See the License for the specific language governing permissions and
limitations under the License.
```

### Unicode-3.0 et variantes : `LICENSE-UNICODE`, lu dans `unicode-ident@1.0.27`, `unicode-properties@0.1.5`

```text
UNICODE LICENSE V3

COPYRIGHT AND PERMISSION NOTICE

Copyright © 1991-2023 Unicode, Inc.

NOTICE TO USER: Carefully read the following legal agreement. BY
DOWNLOADING, INSTALLING, COPYING OR OTHERWISE USING DATA FILES, AND/OR
SOFTWARE, YOU UNEQUIVOCALLY ACCEPT, AND AGREE TO BE BOUND BY, ALL OF THE
TERMS AND CONDITIONS OF THIS AGREEMENT. IF YOU DO NOT AGREE, DO NOT
DOWNLOAD, INSTALL, COPY, DISTRIBUTE OR USE THE DATA FILES OR SOFTWARE.

Permission is hereby granted, free of charge, to any person obtaining a
copy of data files and any associated documentation (the "Data Files") or
software and any associated documentation (the "Software") to deal in the
Data Files or Software without restriction, including without limitation
the rights to use, copy, modify, merge, publish, distribute, and/or sell
copies of the Data Files or Software, and to permit persons to whom the
Data Files or Software are furnished to do so, provided that either (a)
this copyright and permission notice appear with all copies of the Data
Files or Software, or (b) this copyright and permission notice appear in
associated Documentation.

THE DATA FILES AND SOFTWARE ARE PROVIDED "AS IS", WITHOUT WARRANTY OF ANY
KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT OF
THIRD PARTY RIGHTS.

IN NO EVENT SHALL THE COPYRIGHT HOLDER OR HOLDERS INCLUDED IN THIS NOTICE
BE LIABLE FOR ANY CLAIM, OR ANY SPECIAL INDIRECT OR CONSEQUENTIAL DAMAGES,
OR ANY DAMAGES WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS,
WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION,
ARISING OUT OF OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THE DATA
FILES OR SOFTWARE.

Except as contained in this notice, the name of a copyright holder shall
not be used in advertising or otherwise to promote the sale, use or other
dealings in these Data Files or Software without prior written
authorization of the copyright holder.
```

### Unicode-3.0 et variantes : `LICENSE`, lu dans `icu_properties@2.4.0`, `zerovec@0.11.9`, `zerovec-derive@0.11.7`, `zerofrom@0.1.8`, `zerofrom-derive@0.1.8`, `yoke@0.8.4`, `yoke-derive@0.8.4`, `zerotrie@0.2.5`, `icu_provider@2.4.0`, `writeable@0.6.4`, `icu_locale_core@2.4.0`, `tinystr@0.8.5` et 6 autres

```text
UNICODE LICENSE V3

COPYRIGHT AND PERMISSION NOTICE

Copyright © 2020-2024 Unicode, Inc.

NOTICE TO USER: Carefully read the following legal agreement. BY
DOWNLOADING, INSTALLING, COPYING OR OTHERWISE USING DATA FILES, AND/OR
SOFTWARE, YOU UNEQUIVOCALLY ACCEPT, AND AGREE TO BE BOUND BY, ALL OF THE
TERMS AND CONDITIONS OF THIS AGREEMENT. IF YOU DO NOT AGREE, DO NOT
DOWNLOAD, INSTALL, COPY, DISTRIBUTE OR USE THE DATA FILES OR SOFTWARE.

Permission is hereby granted, free of charge, to any person obtaining a
copy of data files and any associated documentation (the "Data Files") or
software and any associated documentation (the "Software") to deal in the
Data Files or Software without restriction, including without limitation
the rights to use, copy, modify, merge, publish, distribute, and/or sell
copies of the Data Files or Software, and to permit persons to whom the
Data Files or Software are furnished to do so, provided that either (a)
this copyright and permission notice appear with all copies of the Data
Files or Software, or (b) this copyright and permission notice appear in
associated Documentation.

THE DATA FILES AND SOFTWARE ARE PROVIDED "AS IS", WITHOUT WARRANTY OF ANY
KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT OF
THIRD PARTY RIGHTS.

IN NO EVENT SHALL THE COPYRIGHT HOLDER OR HOLDERS INCLUDED IN THIS NOTICE
BE LIABLE FOR ANY CLAIM, OR ANY SPECIAL INDIRECT OR CONSEQUENTIAL DAMAGES,
OR ANY DAMAGES WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS,
WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION,
ARISING OUT OF OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THE DATA
FILES OR SOFTWARE.

Except as contained in this notice, the name of a copyright holder shall
not be used in advertising or otherwise to promote the sale, use or other
dealings in these Data Files or Software without prior written
authorization of the copyright holder.

SPDX-License-Identifier: Unicode-3.0

—

Portions of ICU4X may have been adapted from ICU4C and/or ICU4J.
ICU 1.8.1 to ICU 57.1 © 1995-2016 International Business Machines Corporation and others.
```

### MPL-2.0 : `LICENSE`, lu dans `cssparser@0.37.0`, `dtoa-short@0.3.5`, `cssparser-macros@0.7.1`

```text
Mozilla Public License Version 2.0
==================================

1. Definitions
--------------

1.1. "Contributor"
    means each individual or legal entity that creates, contributes to
    the creation of, or owns Covered Software.

1.2. "Contributor Version"
    means the combination of the Contributions of others (if any) used
    by a Contributor and that particular Contributor's Contribution.

1.3. "Contribution"
    means Covered Software of a particular Contributor.

1.4. "Covered Software"
    means Source Code Form to which the initial Contributor has attached
    the notice in Exhibit A, the Executable Form of such Source Code
    Form, and Modifications of such Source Code Form, in each case
    including portions thereof.

1.5. "Incompatible With Secondary Licenses"
    means

    (a) that the initial Contributor has attached the notice described
        in Exhibit B to the Covered Software; or

    (b) that the Covered Software was made available under the terms of
        version 1.1 or earlier of the License, but not also under the
        terms of a Secondary License.

1.6. "Executable Form"
    means any form of the work other than Source Code Form.

1.7. "Larger Work"
    means a work that combines Covered Software with other material, in 
    a separate file or files, that is not Covered Software.

1.8. "License"
    means this document.

1.9. "Licensable"
    means having the right to grant, to the maximum extent possible,
    whether at the time of the initial grant or subsequently, any and
    all of the rights conveyed by this License.

1.10. "Modifications"
    means any of the following:

    (a) any file in Source Code Form that results from an addition to,
        deletion from, or modification of the contents of Covered
        Software; or

    (b) any new file in Source Code Form that contains any Covered
        Software.

1.11. "Patent Claims" of a Contributor
    means any patent claim(s), including without limitation, method,
    process, and apparatus claims, in any patent Licensable by such
    Contributor that would be infringed, but for the grant of the
    License, by the making, using, selling, offering for sale, having
    made, import, or transfer of either its Contributions or its
    Contributor Version.

1.12. "Secondary License"
    means either the GNU General Public License, Version 2.0, the GNU
    Lesser General Public License, Version 2.1, the GNU Affero General
    Public License, Version 3.0, or any later versions of those
    licenses.

1.13. "Source Code Form"
    means the form of the work preferred for making modifications.

1.14. "You" (or "Your")
    means an individual or a legal entity exercising rights under this
    License. For legal entities, "You" includes any entity that
    controls, is controlled by, or is under common control with You. For
    purposes of this definition, "control" means (a) the power, direct
    or indirect, to cause the direction or management of such entity,
    whether by contract or otherwise, or (b) ownership of more than
    fifty percent (50%) of the outstanding shares or beneficial
    ownership of such entity.

2. License Grants and Conditions
--------------------------------

2.1. Grants

Each Contributor hereby grants You a world-wide, royalty-free,
non-exclusive license:

(a) under intellectual property rights (other than patent or trademark)
    Licensable by such Contributor to use, reproduce, make available,
    modify, display, perform, distribute, and otherwise exploit its
    Contributions, either on an unmodified basis, with Modifications, or
    as part of a Larger Work; and

(b) under Patent Claims of such Contributor to make, use, sell, offer
    for sale, have made, import, and otherwise transfer either its
    Contributions or its Contributor Version.

2.2. Effective Date

The licenses granted in Section 2.1 with respect to any Contribution
become effective for each Contribution on the date the Contributor first
distributes such Contribution.

2.3. Limitations on Grant Scope

The licenses granted in this Section 2 are the only rights granted under
this License. No additional rights or licenses will be implied from the
distribution or licensing of Covered Software under this License.
Notwithstanding Section 2.1(b) above, no patent license is granted by a
Contributor:

(a) for any code that a Contributor has removed from Covered Software;
    or

(b) for infringements caused by: (i) Your and any other third party's
    modifications of Covered Software, or (ii) the combination of its
    Contributions with other software (except as part of its Contributor
    Version); or

(c) under Patent Claims infringed by Covered Software in the absence of
    its Contributions.

This License does not grant any rights in the trademarks, service marks,
or logos of any Contributor (except as may be necessary to comply with
the notice requirements in Section 3.4).

2.4. Subsequent Licenses

No Contributor makes additional grants as a result of Your choice to
distribute the Covered Software under a subsequent version of this
License (see Section 10.2) or under the terms of a Secondary License (if
permitted under the terms of Section 3.3).

2.5. Representation

Each Contributor represents that the Contributor believes its
Contributions are its original creation(s) or it has sufficient rights
to grant the rights to its Contributions conveyed by this License.

2.6. Fair Use

This License is not intended to limit any rights You have under
applicable copyright doctrines of fair use, fair dealing, or other
equivalents.

2.7. Conditions

Sections 3.1, 3.2, 3.3, and 3.4 are conditions of the licenses granted
in Section 2.1.

3. Responsibilities
-------------------

3.1. Distribution of Source Form

All distribution of Covered Software in Source Code Form, including any
Modifications that You create or to which You contribute, must be under
the terms of this License. You must inform recipients that the Source
Code Form of the Covered Software is governed by the terms of this
License, and how they can obtain a copy of this License. You may not
attempt to alter or restrict the recipients' rights in the Source Code
Form.

3.2. Distribution of Executable Form

If You distribute Covered Software in Executable Form then:

(a) such Covered Software must also be made available in Source Code
    Form, as described in Section 3.1, and You must inform recipients of
    the Executable Form how they can obtain a copy of such Source Code
    Form by reasonable means in a timely manner, at a charge no more
    than the cost of distribution to the recipient; and

(b) You may distribute such Executable Form under the terms of this
    License, or sublicense it under different terms, provided that the
    license for the Executable Form does not attempt to limit or alter
    the recipients' rights in the Source Code Form under this License.

3.3. Distribution of a Larger Work

You may create and distribute a Larger Work under terms of Your choice,
provided that You also comply with the requirements of this License for
the Covered Software. If the Larger Work is a combination of Covered
Software with a work governed by one or more Secondary Licenses, and the
Covered Software is not Incompatible With Secondary Licenses, this
License permits You to additionally distribute such Covered Software
under the terms of such Secondary License(s), so that the recipient of
the Larger Work may, at their option, further distribute the Covered
Software under the terms of either this License or such Secondary
License(s).

3.4. Notices

You may not remove or alter the substance of any license notices
(including copyright notices, patent notices, disclaimers of warranty,
or limitations of liability) contained within the Source Code Form of
the Covered Software, except that You may alter any license notices to
the extent required to remedy known factual inaccuracies.

3.5. Application of Additional Terms

You may choose to offer, and to charge a fee for, warranty, support,
indemnity or liability obligations to one or more recipients of Covered
Software. However, You may do so only on Your own behalf, and not on
behalf of any Contributor. You must make it absolutely clear that any
such warranty, support, indemnity, or liability obligation is offered by
You alone, and You hereby agree to indemnify every Contributor for any
liability incurred by such Contributor as a result of warranty, support,
indemnity or liability terms You offer. You may include additional
disclaimers of warranty and limitations of liability specific to any
jurisdiction.

4. Inability to Comply Due to Statute or Regulation
---------------------------------------------------

If it is impossible for You to comply with any of the terms of this
License with respect to some or all of the Covered Software due to
statute, judicial order, or regulation then You must: (a) comply with
the terms of this License to the maximum extent possible; and (b)
describe the limitations and the code they affect. Such description must
be placed in a text file included with all distributions of the Covered
Software under this License. Except to the extent prohibited by statute
or regulation, such description must be sufficiently detailed for a
recipient of ordinary skill to be able to understand it.

5. Termination
--------------

5.1. The rights granted under this License will terminate automatically
if You fail to comply with any of its terms. However, if You become
compliant, then the rights granted under this License from a particular
Contributor are reinstated (a) provisionally, unless and until such
Contributor explicitly and finally terminates Your grants, and (b) on an
ongoing basis, if such Contributor fails to notify You of the
non-compliance by some reasonable means prior to 60 days after You have
come back into compliance. Moreover, Your grants from a particular
Contributor are reinstated on an ongoing basis if such Contributor
notifies You of the non-compliance by some reasonable means, this is the
first time You have received notice of non-compliance with this License
from such Contributor, and You become compliant prior to 30 days after
Your receipt of the notice.

5.2. If You initiate litigation against any entity by asserting a patent
infringement claim (excluding declaratory judgment actions,
counter-claims, and cross-claims) alleging that a Contributor Version
directly or indirectly infringes any patent, then the rights granted to
You by any and all Contributors for the Covered Software under Section
2.1 of this License shall terminate.

5.3. In the event of termination under Sections 5.1 or 5.2 above, all
end user license agreements (excluding distributors and resellers) which
have been validly granted by You or Your distributors under this License
prior to termination shall survive termination.

************************************************************************
*                                                                      *
*  6. Disclaimer of Warranty                                           *
*  -------------------------                                           *
*                                                                      *
*  Covered Software is provided under this License on an "as is"       *
*  basis, without warranty of any kind, either expressed, implied, or  *
*  statutory, including, without limitation, warranties that the       *
*  Covered Software is free of defects, merchantable, fit for a        *
*  particular purpose or non-infringing. The entire risk as to the     *
*  quality and performance of the Covered Software is with You.        *
*  Should any Covered Software prove defective in any respect, You     *
*  (not any Contributor) assume the cost of any necessary servicing,   *
*  repair, or correction. This disclaimer of warranty constitutes an   *
*  essential part of this License. No use of any Covered Software is   *
*  authorized under this License except under this disclaimer.         *
*                                                                      *
************************************************************************

************************************************************************
*                                                                      *
*  7. Limitation of Liability                                          *
*  --------------------------                                          *
*                                                                      *
*  Under no circumstances and under no legal theory, whether tort      *
*  (including negligence), contract, or otherwise, shall any           *
*  Contributor, or anyone who distributes Covered Software as          *
*  permitted above, be liable to You for any direct, indirect,         *
*  special, incidental, or consequential damages of any character      *
*  including, without limitation, damages for lost profits, loss of    *
*  goodwill, work stoppage, computer failure or malfunction, or any    *
*  and all other commercial damages or losses, even if such party      *
*  shall have been informed of the possibility of such damages. This   *
*  limitation of liability shall not apply to liability for death or   *
*  personal injury resulting from such party's negligence to the       *
*  extent applicable law prohibits such limitation. Some               *
*  jurisdictions do not allow the exclusion or limitation of           *
*  incidental or consequential damages, so this exclusion and          *
*  limitation may not apply to You.                                    *
*                                                                      *
************************************************************************

8. Litigation
-------------

Any litigation relating to this License may be brought only in the
courts of a jurisdiction where the defendant maintains its principal
place of business and such litigation shall be governed by laws of that
jurisdiction, without reference to its conflict-of-law provisions.
Nothing in this Section shall prevent a party's ability to bring
cross-claims or counter-claims.

9. Miscellaneous
----------------

This License represents the complete agreement concerning the subject
matter hereof. If any provision of this License is held to be
unenforceable, such provision shall be reformed only to the extent
necessary to make it enforceable. Any law or regulation which provides
that the language of a contract shall be construed against the drafter
shall not be used to construe this License against a Contributor.

10. Versions of the License
---------------------------

10.1. New Versions

Mozilla Foundation is the license steward. Except as provided in Section
10.3, no one other than the license steward has the right to modify or
publish new versions of this License. Each version will be given a
distinguishing version number.

10.2. Effect of New Versions

You may distribute the Covered Software under the terms of the version
of the License under which You originally received the Covered Software,
or under the terms of any subsequent version published by the license
steward.

10.3. Modified Versions

If you create software not governed by this License, and you want to
create a new license for such software, you may create and use a
modified version of this License if you rename the license and remove
any references to the name of the license steward (except to note that
such modified license differs from this License).

10.4. Distributing Source Code Form that is Incompatible With Secondary
Licenses

If You choose to distribute Source Code Form that is Incompatible With
Secondary Licenses under the terms of this version of the License, the
notice described in Exhibit B of this License must be attached.

Exhibit A - Source Code Form License Notice
-------------------------------------------

  This Source Code Form is subject to the terms of the Mozilla Public
  License, v. 2.0. If a copy of the MPL was not distributed with this
  file, You can obtain one at http://mozilla.org/MPL/2.0/.

If it is not possible or desirable to put the notice in a particular
file, then You may include the notice in a location (such as a LICENSE
file in a relevant directory) where a recipient would be likely to look
for such a notice.

You may add additional accurate notices of copyright ownership.

Exhibit B - "Incompatible With Secondary Licenses" Notice
---------------------------------------------------------

  This Source Code Form is "Incompatible With Secondary Licenses", as
  defined by the Mozilla Public License, v. 2.0.
```

### MPL-2.0 : `LICENSE.txt`, lu dans `option-ext@0.2.0`

```text
Mozilla Public License Version 2.0
==================================

1. Definitions
--------------

1.1. "Contributor"
    means each individual or legal entity that creates, contributes to
    the creation of, or owns Covered Software.

1.2. "Contributor Version"
    means the combination of the Contributions of others (if any) used
    by a Contributor and that particular Contributor's Contribution.

1.3. "Contribution"
    means Covered Software of a particular Contributor.

1.4. "Covered Software"
    means Source Code Form to which the initial Contributor has attached
    the notice in Exhibit A, the Executable Form of such Source Code
    Form, and Modifications of such Source Code Form, in each case
    including portions thereof.

1.5. "Incompatible With Secondary Licenses"
    means

    (a) that the initial Contributor has attached the notice described
        in Exhibit B to the Covered Software; or

    (b) that the Covered Software was made available under the terms of
        version 1.1 or earlier of the License, but not also under the
        terms of a Secondary License.

1.6. "Executable Form"
    means any form of the work other than Source Code Form.

1.7. "Larger Work"
    means a work that combines Covered Software with other material, in 
    a separate file or files, that is not Covered Software.

1.8. "License"
    means this document.

1.9. "Licensable"
    means having the right to grant, to the maximum extent possible,
    whether at the time of the initial grant or subsequently, any and
    all of the rights conveyed by this License.

1.10. "Modifications"
    means any of the following:

    (a) any file in Source Code Form that results from an addition to,
        deletion from, or modification of the contents of Covered
        Software; or

    (b) any new file in Source Code Form that contains any Covered
        Software.

1.11. "Patent Claims" of a Contributor
    means any patent claim(s), including without limitation, method,
    process, and apparatus claims, in any patent Licensable by such
    Contributor that would be infringed, but for the grant of the
    License, by the making, using, selling, offering for sale, having
    made, import, or transfer of either its Contributions or its
    Contributor Version.

1.12. "Secondary License"
    means either the GNU General Public License, Version 2.0, the GNU
    Lesser General Public License, Version 2.1, the GNU Affero General
    Public License, Version 3.0, or any later versions of those
    licenses.

1.13. "Source Code Form"
    means the form of the work preferred for making modifications.

1.14. "You" (or "Your")
    means an individual or a legal entity exercising rights under this
    License. For legal entities, "You" includes any entity that
    controls, is controlled by, or is under common control with You. For
    purposes of this definition, "control" means (a) the power, direct
    or indirect, to cause the direction or management of such entity,
    whether by contract or otherwise, or (b) ownership of more than
    fifty percent (50%) of the outstanding shares or beneficial
    ownership of such entity.

2. License Grants and Conditions
--------------------------------

2.1. Grants

Each Contributor hereby grants You a world-wide, royalty-free,
non-exclusive license:

(a) under intellectual property rights (other than patent or trademark)
    Licensable by such Contributor to use, reproduce, make available,
    modify, display, perform, distribute, and otherwise exploit its
    Contributions, either on an unmodified basis, with Modifications, or
    as part of a Larger Work; and

(b) under Patent Claims of such Contributor to make, use, sell, offer
    for sale, have made, import, and otherwise transfer either its
    Contributions or its Contributor Version.

2.2. Effective Date

The licenses granted in Section 2.1 with respect to any Contribution
become effective for each Contribution on the date the Contributor first
distributes such Contribution.

2.3. Limitations on Grant Scope

The licenses granted in this Section 2 are the only rights granted under
this License. No additional rights or licenses will be implied from the
distribution or licensing of Covered Software under this License.
Notwithstanding Section 2.1(b) above, no patent license is granted by a
Contributor:

(a) for any code that a Contributor has removed from Covered Software;
    or

(b) for infringements caused by: (i) Your and any other third party's
    modifications of Covered Software, or (ii) the combination of its
    Contributions with other software (except as part of its Contributor
    Version); or

(c) under Patent Claims infringed by Covered Software in the absence of
    its Contributions.

This License does not grant any rights in the trademarks, service marks,
or logos of any Contributor (except as may be necessary to comply with
the notice requirements in Section 3.4).

2.4. Subsequent Licenses

No Contributor makes additional grants as a result of Your choice to
distribute the Covered Software under a subsequent version of this
License (see Section 10.2) or under the terms of a Secondary License (if
permitted under the terms of Section 3.3).

2.5. Representation

Each Contributor represents that the Contributor believes its
Contributions are its original creation(s) or it has sufficient rights
to grant the rights to its Contributions conveyed by this License.

2.6. Fair Use

This License is not intended to limit any rights You have under
applicable copyright doctrines of fair use, fair dealing, or other
equivalents.

2.7. Conditions

Sections 3.1, 3.2, 3.3, and 3.4 are conditions of the licenses granted
in Section 2.1.

3. Responsibilities
-------------------

3.1. Distribution of Source Form

All distribution of Covered Software in Source Code Form, including any
Modifications that You create or to which You contribute, must be under
the terms of this License. You must inform recipients that the Source
Code Form of the Covered Software is governed by the terms of this
License, and how they can obtain a copy of this License. You may not
attempt to alter or restrict the recipients' rights in the Source Code
Form.

3.2. Distribution of Executable Form

If You distribute Covered Software in Executable Form then:

(a) such Covered Software must also be made available in Source Code
    Form, as described in Section 3.1, and You must inform recipients of
    the Executable Form how they can obtain a copy of such Source Code
    Form by reasonable means in a timely manner, at a charge no more
    than the cost of distribution to the recipient; and

(b) You may distribute such Executable Form under the terms of this
    License, or sublicense it under different terms, provided that the
    license for the Executable Form does not attempt to limit or alter
    the recipients' rights in the Source Code Form under this License.

3.3. Distribution of a Larger Work

You may create and distribute a Larger Work under terms of Your choice,
provided that You also comply with the requirements of this License for
the Covered Software. If the Larger Work is a combination of Covered
Software with a work governed by one or more Secondary Licenses, and the
Covered Software is not Incompatible With Secondary Licenses, this
License permits You to additionally distribute such Covered Software
under the terms of such Secondary License(s), so that the recipient of
the Larger Work may, at their option, further distribute the Covered
Software under the terms of either this License or such Secondary
License(s).

3.4. Notices

You may not remove or alter the substance of any license notices
(including copyright notices, patent notices, disclaimers of warranty,
or limitations of liability) contained within the Source Code Form of
the Covered Software, except that You may alter any license notices to
the extent required to remedy known factual inaccuracies.

3.5. Application of Additional Terms

You may choose to offer, and to charge a fee for, warranty, support,
indemnity or liability obligations to one or more recipients of Covered
Software. However, You may do so only on Your own behalf, and not on
behalf of any Contributor. You must make it absolutely clear that any
such warranty, support, indemnity, or liability obligation is offered by
You alone, and You hereby agree to indemnify every Contributor for any
liability incurred by such Contributor as a result of warranty, support,
indemnity or liability terms You offer. You may include additional
disclaimers of warranty and limitations of liability specific to any
jurisdiction.

4. Inability to Comply Due to Statute or Regulation
---------------------------------------------------

If it is impossible for You to comply with any of the terms of this
License with respect to some or all of the Covered Software due to
statute, judicial order, or regulation then You must: (a) comply with
the terms of this License to the maximum extent possible; and (b)
describe the limitations and the code they affect. Such description must
be placed in a text file included with all distributions of the Covered
Software under this License. Except to the extent prohibited by statute
or regulation, such description must be sufficiently detailed for a
recipient of ordinary skill to be able to understand it.

5. Termination
--------------

5.1. The rights granted under this License will terminate automatically
if You fail to comply with any of its terms. However, if You become
compliant, then the rights granted under this License from a particular
Contributor are reinstated (a) provisionally, unless and until such
Contributor explicitly and finally terminates Your grants, and (b) on an
ongoing basis, if such Contributor fails to notify You of the
non-compliance by some reasonable means prior to 60 days after You have
come back into compliance. Moreover, Your grants from a particular
Contributor are reinstated on an ongoing basis if such Contributor
notifies You of the non-compliance by some reasonable means, this is the
first time You have received notice of non-compliance with this License
from such Contributor, and You become compliant prior to 30 days after
Your receipt of the notice.

5.2. If You initiate litigation against any entity by asserting a patent
infringement claim (excluding declaratory judgment actions,
counter-claims, and cross-claims) alleging that a Contributor Version
directly or indirectly infringes any patent, then the rights granted to
You by any and all Contributors for the Covered Software under Section
2.1 of this License shall terminate.

5.3. In the event of termination under Sections 5.1 or 5.2 above, all
end user license agreements (excluding distributors and resellers) which
have been validly granted by You or Your distributors under this License
prior to termination shall survive termination.

************************************************************************
*                                                                      *
*  6. Disclaimer of Warranty                                           *
*  -------------------------                                           *
*                                                                      *
*  Covered Software is provided under this License on an "as is"       *
*  basis, without warranty of any kind, either expressed, implied, or  *
*  statutory, including, without limitation, warranties that the       *
*  Covered Software is free of defects, merchantable, fit for a        *
*  particular purpose or non-infringing. The entire risk as to the     *
*  quality and performance of the Covered Software is with You.        *
*  Should any Covered Software prove defective in any respect, You     *
*  (not any Contributor) assume the cost of any necessary servicing,   *
*  repair, or correction. This disclaimer of warranty constitutes an   *
*  essential part of this License. No use of any Covered Software is   *
*  authorized under this License except under this disclaimer.         *
*                                                                      *
************************************************************************

************************************************************************
*                                                                      *
*  7. Limitation of Liability                                          *
*  --------------------------                                          *
*                                                                      *
*  Under no circumstances and under no legal theory, whether tort      *
*  (including negligence), contract, or otherwise, shall any           *
*  Contributor, or anyone who distributes Covered Software as          *
*  permitted above, be liable to You for any direct, indirect,         *
*  special, incidental, or consequential damages of any character      *
*  including, without limitation, damages for lost profits, loss of    *
*  goodwill, work stoppage, computer failure or malfunction, or any    *
*  and all other commercial damages or losses, even if such party      *
*  shall have been informed of the possibility of such damages. This   *
*  limitation of liability shall not apply to liability for death or   *
*  personal injury resulting from such party's negligence to the       *
*  extent applicable law prohibits such limitation. Some               *
*  jurisdictions do not allow the exclusion or limitation of           *
*  incidental or consequential damages, so this exclusion and          *
*  limitation may not apply to You.                                    *
*                                                                      *
************************************************************************

8. Litigation
-------------

Any litigation relating to this License may be brought only in the
courts of a jurisdiction where the defendant maintains its principal
place of business and such litigation shall be governed by laws of that
jurisdiction, without reference to its conflict-of-law provisions.
Nothing in this Section shall prevent a party's ability to bring
cross-claims or counter-claims.

9. Miscellaneous
----------------

This License represents the complete agreement concerning the subject
matter hereof. If any provision of this License is held to be
unenforceable, such provision shall be reformed only to the extent
necessary to make it enforceable. Any law or regulation which provides
that the language of a contract shall be construed against the drafter
shall not be used to construe this License against a Contributor.

10. Versions of the License
---------------------------

10.1. New Versions

Mozilla Foundation is the license steward. Except as provided in Section
10.3, no one other than the license steward has the right to modify or
publish new versions of this License. Each version will be given a
distinguishing version number.

10.2. Effect of New Versions

You may distribute the Covered Software under the terms of the version
of the License under which You originally received the Covered Software,
or under the terms of any subsequent version published by the license
steward.

10.3. Modified Versions

If you create software not governed by this License, and you want to
create a new license for such software, you may create and use a
modified version of this License if you rename the license and remove
any references to the name of the license steward (except to note that
such modified license differs from this License).

10.4. Distributing Source Code Form that is Incompatible With Secondary
Licenses

If You choose to distribute Source Code Form that is Incompatible With
Secondary Licenses under the terms of this version of the License, the
notice described in Exhibit B of this License must be attached.

Exhibit A - Source Code Form License Notice
-------------------------------------------

  This Source Code Form is subject to the terms of the Mozilla Public
  License, v. 2.0. If a copy of the MPL was not distributed with this
  file, You can obtain one at https://mozilla.org/MPL/2.0/.

If it is not possible or desirable to put the notice in a particular
file, then You may include the notice in a location (such as a LICENSE
file in a relevant directory) where a recipient would be likely to look
for such a notice.

You may add additional accurate notices of copyright ownership.

Exhibit B - "Incompatible With Secondary Licenses" Notice
---------------------------------------------------------

  This Source Code Form is "Incompatible With Secondary Licenses", as
  defined by the Mozilla Public License, v. 2.0.
```

### BSD-3-Clause : `LICENSE.BSD-3-Clause`, lu dans `brotli@9.1.3`, `brotli-decompressor@6.3.2`, `alloc-no-stdlib@3.0.0`

```text
Copyright (c) 2016 Dropbox, Inc.
All rights reserved.

Redistribution and use in source and binary forms, with or without modification, are permitted provided that the following conditions are met:

1. Redistributions of source code must retain the above copyright notice, this list of conditions and the following disclaimer.

2. Redistributions in binary form must reproduce the above copyright notice, this list of conditions and the following disclaimer in the documentation and/or other materials provided with the distribution.

3. Neither the name of the copyright holder nor the names of its contributors may be used to endorse or promote products derived from this software without specific prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
```

### BSD-3-Clause : `LICENSE.md`, lu dans `moxcms@0.8.1`, `pxfm@0.1.30`, `encoding_rs@0.8.44`

```text
Copyright (c) Radzivon Bartoshyk. All rights reserved.

Redistribution and use in source and binary forms, with or without modification,
are permitted provided that the following conditions are met:

1.  Redistributions of source code must retain the above copyright notice, this
    list of conditions and the following disclaimer.

2.  Redistributions in binary form must reproduce the above copyright notice,
    this list of conditions and the following disclaimer in the documentation
    and/or other materials provided with the distribution.

3.  Neither the name of the copyright holder nor the names of its
    contributors may be used to endorse or promote products derived from
    this software without specific prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS"
AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE
IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE
FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL
DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR
SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER
CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY,
OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
```

### BSD-3-Clause : `LICENSE`, lu dans `tiny-skia-path@0.12.0`

```text
Copyright (c) 2011 Google Inc. All rights reserved.
Copyright (c) 2020 Yevhenii Reizner All rights reserved.

Redistribution and use in source and binary forms, with or without
modification, are permitted provided that the following conditions are
met:

  * Redistributions of source code must retain the above copyright
    notice, this list of conditions and the following disclaimer.

  * Redistributions in binary form must reproduce the above copyright
    notice, this list of conditions and the following disclaimer in
    the documentation and/or other materials provided with the
    distribution.

  * Neither the name of the copyright holder nor the names of its
    contributors may be used to endorse or promote products derived
    from this software without specific prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS
"AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT
LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR
A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT
OWNER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL,
SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT
LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE,
DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY
THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT
(INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
```

### BSD-2-Clause : `LICENSE`, lu dans `arrayref@0.3.9`

```text
Copyright (c) 2015 David Roundy <roundyd@physics.oregonstate.edu>
All rights reserved.

Redistribution and use in source and binary forms, with or without
modification, are permitted provided that the following conditions are
met:

1. Redistributions of source code must retain the above copyright
   notice, this list of conditions and the following disclaimer.

2. Redistributions in binary form must reproduce the above copyright
   notice, this list of conditions and the following disclaimer in the
   documentation and/or other materials provided with the
   distribution.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS
"AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT
LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR
A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT
HOLDER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL,
SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT
LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE,
DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY
THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT
(INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
```

### Zlib : `LICENSE-ZLIB`, lu dans `zune-jpeg@0.5.15`, `zune-core@0.5.3`

```text
zlib License

(C) zune-image developers

This software is provided 'as-is', without any express or implied
warranty. In no event will the authors be held liable for any damages
arising from the use of this software.

Permission is granted to anyone to use this software for any purpose,
including commercial applications, and to alter it and redistribute it
freely, subject to the following restrictions:

1. The origin of this software must not be misrepresented; you must not
   claim that you wrote the original software. If you use this software
   in a product, an acknowledgment in the product documentation would be
   appreciated but is not required.
2. Altered source versions must be plainly marked as such, and must not be
   misrepresented as being the original software.
3. This notice may not be removed or altered from any source distribution.
```

### 0BSD : `LICENSE-0BSD`, lu dans `adler2@2.0.1`

```text
Copyright (C) Jonas Schievink <jonasschievink@gmail.com>

Permission to use, copy, modify, and/or distribute this software for
any purpose with or without fee is hereby granted.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES
WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF
MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR
ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN
AN ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT
OF OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.
```

### BSL-1.0 : `LICENSE-BOOST`, lu dans `ryu@1.0.23`

```text
Boost Software License - Version 1.0 - August 17th, 2003

Permission is hereby granted, free of charge, to any person or organization
obtaining a copy of the software and accompanying documentation covered by
this license (the "Software") to use, reproduce, display, distribute,
execute, and transmit the Software, and to prepare derivative works of the
Software, and to permit third-parties to whom the Software is furnished to
do so, all subject to the following:

The copyright notices in the Software and this entire statement, including
the above license grant, this restriction and the following disclaimer,
must be included in all copies of the Software, in whole or in part, and
all derivative works of the Software, unless such copies or derivative
works are solely in the form of machine-executable object code generated by
a source language processor.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE, TITLE AND NON-INFRINGEMENT. IN NO EVENT
SHALL THE COPYRIGHT HOLDERS OR ANYONE DISTRIBUTING THE SOFTWARE BE LIABLE
FOR ANY DAMAGES OR OTHER LIABILITY, WHETHER IN CONTRACT, TORT OR OTHERWISE,
ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER
DEALINGS IN THE SOFTWARE.
```

### Unlicense : `COPYING`, lu dans `memchr@2.8.3`, `walkdir@2.5.0`, `winapi-util@0.1.11`, `same-file@1.0.6`, `aho-corasick@1.1.5`, `jiff@0.2.46`, `jiff-tzdb-platform@0.1.3`, `jiff-tzdb@0.1.10`, `jiff-core@0.1.8`, `byteorder@1.5.0`

```text
This project is dual-licensed under the Unlicense and MIT licenses.

You may use this code under the terms of either license.
```

### Unlicense : `UNLICENSE`, lu dans `memchr@2.8.3`, `walkdir@2.5.0`, `winapi-util@0.1.11`, `same-file@1.0.6`, `aho-corasick@1.1.5`, `jiff@0.2.46`, `jiff-tzdb-platform@0.1.3`, `jiff-tzdb@0.1.10`, `jiff-core@0.1.8`, `byteorder@1.5.0`, `byteorder-lite@0.1.0`

```text
This is free and unencumbered software released into the public domain.

Anyone is free to copy, modify, publish, use, compile, sell, or
distribute this software, either in source code form or as a compiled
binary, for any purpose, commercial or non-commercial, and by any
means.

In jurisdictions that recognize copyright laws, the author or authors
of this software dedicate any and all copyright interest in the
software to the public domain. We make this dedication for the benefit
of the public at large and to the detriment of our heirs and
successors. We intend this dedication to be an overt act of
relinquishment in perpetuity of all present and future rights to this
software under copyright law.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT.
IN NO EVENT SHALL THE AUTHORS BE LIABLE FOR ANY CLAIM, DAMAGES OR
OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE,
ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR
OTHER DEALINGS IN THE SOFTWARE.

For more information, please refer to <http://unlicense.org/>
```

### Autres textes (Zlib, CC0, MIT-0, dispositions propres) : `LICENSE-ZLIB.md`, lu dans `tinyvec@1.13.3`, `foldhash@0.2.0`, `raw-window-handle@0.6.2`, `miniz_oxide@0.8.9`, `zlib-rs@0.6.8`, `miniz_oxide@0.9.1`, `static_vcruntime@3.0.0`, `bytemuck@1.25.2`, `bytemuck_derive@1.12.1`

```text
Copyright (c) 2019 Daniel "Lokathor" Gee.

This software is provided 'as-is', without any express or implied warranty. In no event will the authors be held liable for any damages arising from the use of this software.

Permission is granted to anyone to use this software for any purpose, including commercial applications, and to alter it and redistribute it freely, subject to the following restrictions:

1. The origin of this software must not be misrepresented; you must not claim that you wrote the original software. If you use this software in a product, an acknowledgment in the product documentation would be appreciated but is not required.

2. Altered source versions must be plainly marked as such, and must not be misrepresented as being the original software.

3. This notice may not be removed or altered from any source distribution.
```

### Autres textes (Zlib, CC0, MIT-0, dispositions propres) : `LICENSE`, lu dans `dunce@1.0.5`, `constant_time_eq@0.6.1`

```text
Creative Commons Legal Code

CC0 1.0 Universal

    CREATIVE COMMONS CORPORATION IS NOT A LAW FIRM AND DOES NOT PROVIDE
    LEGAL SERVICES. DISTRIBUTION OF THIS DOCUMENT DOES NOT CREATE AN
    ATTORNEY-CLIENT RELATIONSHIP. CREATIVE COMMONS PROVIDES THIS
    INFORMATION ON AN "AS-IS" BASIS. CREATIVE COMMONS MAKES NO WARRANTIES
    REGARDING THE USE OF THIS DOCUMENT OR THE INFORMATION OR WORKS
    PROVIDED HEREUNDER, AND DISCLAIMS LIABILITY FOR DAMAGES RESULTING FROM
    THE USE OF THIS DOCUMENT OR THE INFORMATION OR WORKS PROVIDED
    HEREUNDER.

Statement of Purpose

The laws of most jurisdictions throughout the world automatically confer
exclusive Copyright and Related Rights (defined below) upon the creator
and subsequent owner(s) (each and all, an "owner") of an original work of
authorship and/or a database (each, a "Work").

Certain owners wish to permanently relinquish those rights to a Work for
the purpose of contributing to a commons of creative, cultural and
scientific works ("Commons") that the public can reliably and without fear
of later claims of infringement build upon, modify, incorporate in other
works, reuse and redistribute as freely as possible in any form whatsoever
and for any purposes, including without limitation commercial purposes.
These owners may contribute to the Commons to promote the ideal of a free
culture and the further production of creative, cultural and scientific
works, or to gain reputation or greater distribution for their Work in
part through the use and efforts of others.

For these and/or other purposes and motivations, and without any
expectation of additional consideration or compensation, the person
associating CC0 with a Work (the "Affirmer"), to the extent that he or she
is an owner of Copyright and Related Rights in the Work, voluntarily
elects to apply CC0 to the Work and publicly distribute the Work under its
terms, with knowledge of his or her Copyright and Related Rights in the
Work and the meaning and intended legal effect of CC0 on those rights.

1. Copyright and Related Rights. A Work made available under CC0 may be
protected by copyright and related or neighboring rights ("Copyright and
Related Rights"). Copyright and Related Rights include, but are not
limited to, the following:

  i. the right to reproduce, adapt, distribute, perform, display,
     communicate, and translate a Work;
 ii. moral rights retained by the original author(s) and/or performer(s);
iii. publicity and privacy rights pertaining to a person's image or
     likeness depicted in a Work;
 iv. rights protecting against unfair competition in regards to a Work,
     subject to the limitations in paragraph 4(a), below;
  v. rights protecting the extraction, dissemination, use and reuse of data
     in a Work;
 vi. database rights (such as those arising under Directive 96/9/EC of the
     European Parliament and of the Council of 11 March 1996 on the legal
     protection of databases, and under any national implementation
     thereof, including any amended or successor version of such
     directive); and
vii. other similar, equivalent or corresponding rights throughout the
     world based on applicable law or treaty, and any national
     implementations thereof.

2. Waiver. To the greatest extent permitted by, but not in contravention
of, applicable law, Affirmer hereby overtly, fully, permanently,
irrevocably and unconditionally waives, abandons, and surrenders all of
Affirmer's Copyright and Related Rights and associated claims and causes
of action, whether now known or unknown (including existing as well as
future claims and causes of action), in the Work (i) in all territories
worldwide, (ii) for the maximum duration provided by applicable law or
treaty (including future time extensions), (iii) in any current or future
medium and for any number of copies, and (iv) for any purpose whatsoever,
including without limitation commercial, advertising or promotional
purposes (the "Waiver"). Affirmer makes the Waiver for the benefit of each
member of the public at large and to the detriment of Affirmer's heirs and
successors, fully intending that such Waiver shall not be subject to
revocation, rescission, cancellation, termination, or any other legal or
equitable action to disrupt the quiet enjoyment of the Work by the public
as contemplated by Affirmer's express Statement of Purpose.

3. Public License Fallback. Should any part of the Waiver for any reason
be judged legally invalid or ineffective under applicable law, then the
Waiver shall be preserved to the maximum extent permitted taking into
account Affirmer's express Statement of Purpose. In addition, to the
extent the Waiver is so judged Affirmer hereby grants to each affected
person a royalty-free, non transferable, non sublicensable, non exclusive,
irrevocable and unconditional license to exercise Affirmer's Copyright and
Related Rights in the Work (i) in all territories worldwide, (ii) for the
maximum duration provided by applicable law or treaty (including future
time extensions), (iii) in any current or future medium and for any number
of copies, and (iv) for any purpose whatsoever, including without
limitation commercial, advertising or promotional purposes (the
"License"). The License shall be deemed effective as of the date CC0 was
applied by Affirmer to the Work. Should any part of the License for any
reason be judged legally invalid or ineffective under applicable law, such
partial invalidity or ineffectiveness shall not invalidate the remainder
of the License, and in such case Affirmer hereby affirms that he or she
will not (i) exercise any of his or her remaining Copyright and Related
Rights in the Work or (ii) assert any associated claims and causes of
action with respect to the Work, in either case contrary to Affirmer's
express Statement of Purpose.

4. Limitations and Disclaimers.

 a. No trademark or patent rights held by Affirmer are waived, abandoned,
    surrendered, licensed or otherwise affected by this document.
 b. Affirmer offers the Work as-is and makes no representations or
    warranties of any kind concerning the Work, express, implied,
    statutory or otherwise, including without limitation warranties of
    title, merchantability, fitness for a particular purpose, non
    infringement, or the absence of latent or other defects, accuracy, or
    the present or absence of errors, whether or not discoverable, all to
    the greatest extent permissible under applicable law.
 c. Affirmer disclaims responsibility for clearing rights of other persons
    that may apply to the Work or any use thereof, including without
    limitation any person's Copyright and Related Rights in the Work.
    Further, Affirmer disclaims responsibility for obtaining any necessary
    consents, permissions or other rights required for any use of the
    Work.
 d. Affirmer understands and acknowledges that Creative Commons is not a
    party to this document and has no duty or obligation with respect to
    this CC0 or use of the Work.
```

### Autres textes (Zlib, CC0, MIT-0, dispositions propres) : `LICENSE`, lu dans `typenum@1.20.1`

```text
MIT OR Apache-2.0
```

### Autres textes (Zlib, CC0, MIT-0, dispositions propres) : `LICENSE`, lu dans `static_vcruntime@3.0.0`

```text
MIT OR Apache-2.0 OR Zlib
```

### OFL-1.1 (modèle : `apps/web/public/fonts/caladea/OFL.txt`)

Chaque famille a son titulaire en tête de son propre `OFL.txt` (voir « Polices ») ; le corps de la licence est le même.

```text
Copyright 2012 The Caladea Project Authors (https://github.com/huertatipografica/Caladea)

This Font Software is licensed under the SIL Open Font License, Version 1.1.
This license is copied below, and is also available with a FAQ at:
http://scripts.sil.org/OFL


-----------------------------------------------------------
SIL OPEN FONT LICENSE Version 1.1 - 26 February 2007
-----------------------------------------------------------

PREAMBLE
The goals of the Open Font License (OFL) are to stimulate worldwide
development of collaborative font projects, to support the font creation
efforts of academic and linguistic communities, and to provide a free and
open framework in which fonts may be shared and improved in partnership
with others.

The OFL allows the licensed fonts to be used, studied, modified and
redistributed freely as long as they are not sold by themselves. The
fonts, including any derivative works, can be bundled, embedded, 
redistributed and/or sold with any software provided that any reserved
names are not used by derivative works. The fonts and derivatives,
however, cannot be released under any other type of license. The
requirement for fonts to remain under this license does not apply
to any document created using the fonts or their derivatives.

DEFINITIONS
"Font Software" refers to the set of files released by the Copyright
Holder(s) under this license and clearly marked as such. This may
include source files, build scripts and documentation.

"Reserved Font Name" refers to any names specified as such after the
copyright statement(s).

"Original Version" refers to the collection of Font Software components as
distributed by the Copyright Holder(s).

"Modified Version" refers to any derivative made by adding to, deleting,
or substituting -- in part or in whole -- any of the components of the
Original Version, by changing formats or by porting the Font Software to a
new environment.

"Author" refers to any designer, engineer, programmer, technical
writer or other person who contributed to the Font Software.

PERMISSION & CONDITIONS
Permission is hereby granted, free of charge, to any person obtaining
a copy of the Font Software, to use, study, copy, merge, embed, modify,
redistribute, and sell modified and unmodified copies of the Font
Software, subject to the following conditions:

1) Neither the Font Software nor any of its individual components,
in Original or Modified Versions, may be sold by itself.

2) Original or Modified Versions of the Font Software may be bundled,
redistributed and/or sold with any software, provided that each copy
contains the above copyright notice and this license. These can be
included either as stand-alone text files, human-readable headers or
in the appropriate machine-readable metadata fields within text or
binary files as long as those fields can be easily viewed by the user.

3) No Modified Version of the Font Software may use the Reserved Font
Name(s) unless explicit written permission is granted by the corresponding
Copyright Holder. This restriction only applies to the primary font name as
presented to the users.

4) The name(s) of the Copyright Holder(s) or the Author(s) of the Font
Software shall not be used to promote, endorse or advertise any
Modified Version, except to acknowledge the contribution(s) of the
Copyright Holder(s) and the Author(s) or with their explicit written
permission.

5) The Font Software, modified or unmodified, in part or in whole,
must be distributed entirely under this license, and must not be
distributed under any other license. The requirement for fonts to
remain under this license does not apply to any document created
using the Font Software.

TERMINATION
This license becomes null and void if any of the above conditions are
not met.

DISCLAIMER
THE FONT SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO ANY WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT
OF COPYRIGHT, PATENT, TRADEMARK, OR OTHER RIGHT. IN NO EVENT SHALL THE
COPYRIGHT HOLDER BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY,
INCLUDING ANY GENERAL, SPECIAL, INDIRECT, INCIDENTAL, OR CONSEQUENTIAL
DAMAGES, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING
FROM, OUT OF THE USE OR INABILITY TO USE THE FONT SOFTWARE OR FROM
OTHER DEALINGS IN THE FONT SOFTWARE.
```

### Zlib et MIT de `pako` 1.0.11 (npm, `(MIT AND Zlib)`)

```text
(The MIT License)

Copyright (C) 2014-2017 by Vitaly Puzrin and Andrei Tuputcyn

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
```

### 0BSD : `tslib` 1.14.1 (npm)

```text
Copyright (c) Microsoft Corporation.

Permission to use, copy, modify, and/or distribute this software for any
purpose with or without fee is hereby granted.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES WITH
REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF MERCHANTABILITY
AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR ANY SPECIAL, DIRECT,
INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES WHATSOEVER RESULTING FROM
LOSS OF USE, DATA OR PROFITS, WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE OR
OTHER TORTIOUS ACTION, ARISING OUT OF OR IN CONNECTION WITH THE USE OR
PERFORMANCE OF THIS SOFTWARE.
```

## Textes particuliers

### NOTICE de `subsetter` 0.2.6 (Apache-2.0)

Extrait : les sections « Code » (ttf-parser, fonttools, MIT). La suite du fichier (« Fonts ») décrit des polices de test du dépôt, non livrées avec le crate compilé.

```text
# Code

ttf-parser
Code from ttf-parser was used/adapted for the following parts:
- Reader, Writer, LazyArray16 and LazyArray16Iter
- `name` table parsing.
- `hmtx` table parsing.
- Most of the `cff` parsing logic as well auxiliary structs and functions
such as `calc_subroutine_bias`, `SIDMetadata`, `CIDMetadata` `RealNumber`,
`Index`, `IndexSize`, `OffsetSize`, `FDSelect`, `ArgumentStack`, `Top Dict` and `FONT Dict`,
`DictionaryParser`.

The MIT license applies:

Copyright (c) 2018 Yevhenii Reizner

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.

==============================================================================

fonttools
Code from fonttools was used/adapted for the following parts:
- The `Decompiler` for charstrings.

The MIT license applies:
MIT License

Copyright (c) 2017 Just van Rossum

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

### Texte MIT de `libm` (code repris dans `dpi`) : `dpi@0.1.2/LICENSE-LIBM-MIT`

```text
rust-lang/libm as a whole is available for use under the MIT license:

------------------------------------------------------------------------------
Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
------------------------------------------------------------------------------

This Rust library contains the following copyrights:

    Copyright (c) 2018 Jorge Aparicio

Portions of this software are derived from third-party works licensed under
terms compatible with the above MIT license:

* musl libc https://www.musl-libc.org/. This library contains the following
  copyright:

      Copyright © 2005-2020 Rich Felker, et al.

* The CORE-MATH project https://core-math.gitlabpages.inria.fr/. CORE-MATH
  routines are available under the MIT license on a per-file basis.

The musl libc COPYRIGHT file also includes the following notice relevant to
math portions of the library:

------------------------------------------------------------------------------
Much of the math library code (src/math/* and src/complex/*) is
Copyright © 1993,2004 Sun Microsystems or
Copyright © 2003-2011 David Schultz or
Copyright © 2003-2009 Steven G. Kargl or
Copyright © 2003-2009 Bruce D. Evans or
Copyright © 2008 Stephen L. Moshier or
Copyright © 2017-2018 Arm Limited
and labelled as such in comments in the individual source files. All
have been licensed under extremely permissive terms.
------------------------------------------------------------------------------
```

### MIT de `dom_query` (mentionne le projet `nipper`) : `dom_query@0.28.0/LICENSE`

```text
MIT License

Copyright (c) 2023 Mykola Humanov

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

---

This project contains portions of code and architectural concepts originally 
derived from the "nipper" project (https://github.com/importcjj/nipper), 
developed by Chen Jiaju, licensed under the MIT License and the Apache License 2.0 (dual licensed).
```

### Ressources de `pdfjs-dist` 6.5.438 copiées dans `dist/pdfjs`

#### `cmaps/LICENSE`

```text
%%Copyright: -----------------------------------------------------------
%%Copyright: Copyright 1990-2009 Adobe Systems Incorporated.
%%Copyright: All rights reserved.
%%Copyright:
%%Copyright: Redistribution and use in source and binary forms, with or
%%Copyright: without modification, are permitted provided that the
%%Copyright: following conditions are met:
%%Copyright:
%%Copyright: Redistributions of source code must retain the above
%%Copyright: copyright notice, this list of conditions and the following
%%Copyright: disclaimer.
%%Copyright:
%%Copyright: Redistributions in binary form must reproduce the above
%%Copyright: copyright notice, this list of conditions and the following
%%Copyright: disclaimer in the documentation and/or other materials
%%Copyright: provided with the distribution. 
%%Copyright:
%%Copyright: Neither the name of Adobe Systems Incorporated nor the names
%%Copyright: of its contributors may be used to endorse or promote
%%Copyright: products derived from this software without specific prior
%%Copyright: written permission. 
%%Copyright:
%%Copyright: THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND
%%Copyright: CONTRIBUTORS "AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES,
%%Copyright: INCLUDING, BUT NOT LIMITED TO, THE IMPLIED WARRANTIES OF
%%Copyright: MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
%%Copyright: DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR
%%Copyright: CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL,
%%Copyright: SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT
%%Copyright: NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES;
%%Copyright: LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION)
%%Copyright: HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN
%%Copyright: CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR
%%Copyright: OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS
%%Copyright: SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
%%Copyright: -----------------------------------------------------------
```

#### `standard_fonts/LICENSE_FOXIT`

```text
// Copyright 2014 PDFium Authors. All rights reserved.
//
// Redistribution and use in source and binary forms, with or without
// modification, are permitted provided that the following conditions are
// met:
//
//    * Redistributions of source code must retain the above copyright
// notice, this list of conditions and the following disclaimer.
//    * Redistributions in binary form must reproduce the above
// copyright notice, this list of conditions and the following disclaimer
// in the documentation and/or other materials provided with the
// distribution.
//    * Neither the name of Google Inc. nor the names of its
// contributors may be used to endorse or promote products derived from
// this software without specific prior written permission.
//
// THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS
// "AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT
// LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR
// A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT
// OWNER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL,
// SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT
// LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE,
// DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY
// THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT
// (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
// OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
```

#### `standard_fonts/LICENSE_LIBERATION`

```text
LICENSE AGREEMENT AND LIMITED PRODUCT WARRANTY
LIBERATION FONT SOFTWARE

This agreement governs the use of the Software and any updates to the Software, regardless of the delivery mechanism. Subject to the following terms, Red Hat, Inc. ("Red Hat") grants to the user ("Client") a license to this work pursuant to the GNU General Public License v.2 with the exceptions set forth below and such other terms as are set forth in this End User License Agreement.

 1. The Software and License Exception. LIBERATION font software  (the "Software") consists of TrueType-OpenType formatted font software for rendering LIBERATION typefaces in sans-serif, serif, and monospaced character styles. You are licensed to use, modify, copy, and distribute the Software pursuant to the GNU General Public License v.2 with the following exceptions:  

  (a) As a special exception, if you create a document which uses this font, and embed this font or unaltered portions of this font into the document, this font does not by itself cause the resulting document to be covered by the GNU General Public License. This exception does not however invalidate any other reasons why the document might be covered by the GNU General Public License. If you modify this font, you may extend this exception to your version of the font, but you are not obligated to do so. If you do not wish to do so, delete this exception statement from your version.

  (b) As a further exception, any distribution of the object code of the Software in a physical product must provide you the right to access and modify the source code for the Software and to reinstall that modified version of the Software in object code form on the same physical product on which you received it.

 2. Intellectual Property Rights. The Software and each of its components, including the source code, documentation, appearance, structure and organization are owned by Red Hat and others and are protected under copyright and other laws. Title to the Software and any component, or to any copy, modification, or merged portion shall remain with the aforementioned, subject to the applicable license. The "LIBERATION" trademark is a trademark of Red Hat, Inc. in the U.S. and other countries. This agreement does not permit Client to distribute modified versions of the Software using Red Hat's trademarks. If Client makes a redistribution of a modified version of the Software, then Client must modify the files names to remove any reference to the Red Hat trademarks and must not use the Red Hat trademarks in any way to reference or promote the modified Software. 

 3. Limited Warranty. To the maximum extent permitted under applicable law, the Software is provided and licensed "as is" without warranty of any kind, expressed or implied, including the implied warranties of merchantability, non-infringement or fitness for a particular purpose. Red Hat does not warrant that the functions contained in the Software will meet Client's requirements or that the operation of the Software will be entirely error free or appear precisely as described in the accompanying documentation. 

 4. Limitation of Remedies and Liability. To the maximum extent permitted by applicable law, Red Hat or any Red Hat authorized dealer will not be liable to Client for any incidental or consequential damages, including lost profits or lost savings arising out of the use or inability to use the Software, even if Red Hat or such dealer has been advised of the possibility of such damages. 

 5. General. If any provision of this agreement is held to be unenforceable, that shall not affect the enforceability of the remaining provisions. This agreement shall be governed by the laws of the State of North Carolina and of the United States, without regard to any conflict of laws provisions, except that the United Nations Convention on the International Sale of Goods shall not apply.
Copyright © 2007-2011 Red Hat, Inc. All rights reserved. LIBERATION is a trademark of Red Hat, Inc.

------------------------------------------------------------------------------

The text of the GNU General Public License, version 2, referenced above:

		    GNU GENERAL PUBLIC LICENSE
		       Version 2, June 1991

 Copyright (C) 1989, 1991 Free Software Foundation, Inc.,
 51 Franklin Street, Fifth Floor, Boston, MA 02110-1301 USA
 Everyone is permitted to copy and distribute verbatim copies
 of this license document, but changing it is not allowed.

			    Preamble

  The licenses for most software are designed to take away your
freedom to share and change it.  By contrast, the GNU General Public
License is intended to guarantee your freedom to share and change free
software--to make sure the software is free for all its users.  This
General Public License applies to most of the Free Software
Foundation's software and to any other program whose authors commit to
using it.  (Some other Free Software Foundation software is covered by
the GNU Lesser General Public License instead.)  You can apply it to
your programs, too.

  When we speak of free software, we are referring to freedom, not
price.  Our General Public Licenses are designed to make sure that you
have the freedom to distribute copies of free software (and charge for
this service if you wish), that you receive source code or can get it
if you want it, that you can change the software or use pieces of it
in new free programs; and that you know you can do these things.

  To protect your rights, we need to make restrictions that forbid
anyone to deny you these rights or to ask you to surrender the rights.
These restrictions translate to certain responsibilities for you if you
distribute copies of the software, or if you modify it.

  For example, if you distribute copies of such a program, whether
gratis or for a fee, you must give the recipients all the rights that
you have.  You must make sure that they, too, receive or can get the
source code.  And you must show them these terms so they know their
rights.

  We protect your rights with two steps: (1) copyright the software, and
(2) offer you this license which gives you legal permission to copy,
distribute and/or modify the software.

  Also, for each author's protection and ours, we want to make certain
that everyone understands that there is no warranty for this free
software.  If the software is modified by someone else and passed on, we
want its recipients to know that what they have is not the original, so
that any problems introduced by others will not reflect on the original
authors' reputations.

  Finally, any free program is threatened constantly by software
patents.  We wish to avoid the danger that redistributors of a free
program will individually obtain patent licenses, in effect making the
program proprietary.  To prevent this, we have made it clear that any
patent must be licensed for everyone's free use or not licensed at all.

  The precise terms and conditions for copying, distribution and
modification follow.

		    GNU GENERAL PUBLIC LICENSE
   TERMS AND CONDITIONS FOR COPYING, DISTRIBUTION AND MODIFICATION

  0. This License applies to any program or other work which contains
a notice placed by the copyright holder saying it may be distributed
under the terms of this General Public License.  The "Program", below,
refers to any such program or work, and a "work based on the Program"
means either the Program or any derivative work under copyright law:
that is to say, a work containing the Program or a portion of it,
either verbatim or with modifications and/or translated into another
language.  (Hereinafter, translation is included without limitation in
the term "modification".)  Each licensee is addressed as "you".

Activities other than copying, distribution and modification are not
covered by this License; they are outside its scope.  The act of
running the Program is not restricted, and the output from the Program
is covered only if its contents constitute a work based on the
Program (independent of having been made by running the Program).
Whether that is true depends on what the Program does.

  1. You may copy and distribute verbatim copies of the Program's
source code as you receive it, in any medium, provided that you
conspicuously and appropriately publish on each copy an appropriate
copyright notice and disclaimer of warranty; keep intact all the
notices that refer to this License and to the absence of any warranty;
and give any other recipients of the Program a copy of this License
along with the Program.

You may charge a fee for the physical act of transferring a copy, and
you may at your option offer warranty protection in exchange for a fee.

  2. You may modify your copy or copies of the Program or any portion
of it, thus forming a work based on the Program, and copy and
distribute such modifications or work under the terms of Section 1
above, provided that you also meet all of these conditions:

    a) You must cause the modified files to carry prominent notices
    stating that you changed the files and the date of any change.

    b) You must cause any work that you distribute or publish, that in
    whole or in part contains or is derived from the Program or any
    part thereof, to be licensed as a whole at no charge to all third
    parties under the terms of this License.

    c) If the modified program normally reads commands interactively
    when run, you must cause it, when started running for such
    interactive use in the most ordinary way, to print or display an
    announcement including an appropriate copyright notice and a
    notice that there is no warranty (or else, saying that you provide
    a warranty) and that users may redistribute the program under
    these conditions, and telling the user how to view a copy of this
    License.  (Exception: if the Program itself is interactive but
    does not normally print such an announcement, your work based on
    the Program is not required to print an announcement.)

These requirements apply to the modified work as a whole.  If
identifiable sections of that work are not derived from the Program,
and can be reasonably considered independent and separate works in
themselves, then this License, and its terms, do not apply to those
sections when you distribute them as separate works.  But when you
distribute the same sections as part of a whole which is a work based
on the Program, the distribution of the whole must be on the terms of
this License, whose permissions for other licensees extend to the
entire whole, and thus to each and every part regardless of who wrote it.

Thus, it is not the intent of this section to claim rights or contest
your rights to work written entirely by you; rather, the intent is to
exercise the right to control the distribution of derivative or
collective works based on the Program.

In addition, mere aggregation of another work not based on the Program
with the Program (or with a work based on the Program) on a volume of
a storage or distribution medium does not bring the other work under
the scope of this License.

  3. You may copy and distribute the Program (or a work based on it,
under Section 2) in object code or executable form under the terms of
Sections 1 and 2 above provided that you also do one of the following:

    a) Accompany it with the complete corresponding machine-readable
    source code, which must be distributed under the terms of Sections
    1 and 2 above on a medium customarily used for software interchange; or,

    b) Accompany it with a written offer, valid for at least three
    years, to give any third party, for a charge no more than your
    cost of physically performing source distribution, a complete
    machine-readable copy of the corresponding source code, to be
    distributed under the terms of Sections 1 and 2 above on a medium
    customarily used for software interchange; or,

    c) Accompany it with the information you received as to the offer
    to distribute corresponding source code.  (This alternative is
    allowed only for noncommercial distribution and only if you
    received the program in object code or executable form with such
    an offer, in accord with Subsection b above.)

The source code for a work means the preferred form of the work for
making modifications to it.  For an executable work, complete source
code means all the source code for all modules it contains, plus any
associated interface definition files, plus the scripts used to
control compilation and installation of the executable.  However, as a
special exception, the source code distributed need not include
anything that is normally distributed (in either source or binary
form) with the major components (compiler, kernel, and so on) of the
operating system on which the executable runs, unless that component
itself accompanies the executable.

If distribution of executable or object code is made by offering
access to copy from a designated place, then offering equivalent
access to copy the source code from the same place counts as
distribution of the source code, even though third parties are not
compelled to copy the source along with the object code.

  4. You may not copy, modify, sublicense, or distribute the Program
except as expressly provided under this License.  Any attempt
otherwise to copy, modify, sublicense or distribute the Program is
void, and will automatically terminate your rights under this License.
However, parties who have received copies, or rights, from you under
this License will not have their licenses terminated so long as such
parties remain in full compliance.

  5. You are not required to accept this License, since you have not
signed it.  However, nothing else grants you permission to modify or
distribute the Program or its derivative works.  These actions are
prohibited by law if you do not accept this License.  Therefore, by
modifying or distributing the Program (or any work based on the
Program), you indicate your acceptance of this License to do so, and
all its terms and conditions for copying, distributing or modifying
the Program or works based on it.

  6. Each time you redistribute the Program (or any work based on the
Program), the recipient automatically receives a license from the
original licensor to copy, distribute or modify the Program subject to
these terms and conditions.  You may not impose any further
restrictions on the recipients' exercise of the rights granted herein.
You are not responsible for enforcing compliance by third parties to
this License.

  7. If, as a consequence of a court judgment or allegation of patent
infringement or for any other reason (not limited to patent issues),
conditions are imposed on you (whether by court order, agreement or
otherwise) that contradict the conditions of this License, they do not
excuse you from the conditions of this License.  If you cannot
distribute so as to satisfy simultaneously your obligations under this
License and any other pertinent obligations, then as a consequence you
may not distribute the Program at all.  For example, if a patent
license would not permit royalty-free redistribution of the Program by
all those who receive copies directly or indirectly through you, then
the only way you could satisfy both it and this License would be to
refrain entirely from distribution of the Program.

If any portion of this section is held invalid or unenforceable under
any particular circumstance, the balance of the section is intended to
apply and the section as a whole is intended to apply in other
circumstances.

It is not the purpose of this section to induce you to infringe any
patents or other property right claims or to contest validity of any
such claims; this section has the sole purpose of protecting the
integrity of the free software distribution system, which is
implemented by public license practices.  Many people have made
generous contributions to the wide range of software distributed
through that system in reliance on consistent application of that
system; it is up to the author/donor to decide if he or she is willing
to distribute software through any other system and a licensee cannot
impose that choice.

This section is intended to make thoroughly clear what is believed to
be a consequence of the rest of this License.

  8. If the distribution and/or use of the Program is restricted in
certain countries either by patents or by copyrighted interfaces, the
original copyright holder who places the Program under this License
may add an explicit geographical distribution limitation excluding
those countries, so that distribution is permitted only in or among
countries not thus excluded.  In such case, this License incorporates
the limitation as if written in the body of this License.

  9. The Free Software Foundation may publish revised and/or new versions
of the General Public License from time to time.  Such new versions will
be similar in spirit to the present version, but may differ in detail to
address new problems or concerns.

Each version is given a distinguishing version number.  If the Program
specifies a version number of this License which applies to it and "any
later version", you have the option of following the terms and conditions
either of that version or of any later version published by the Free
Software Foundation.  If the Program does not specify a version number of
this License, you may choose any version ever published by the Free Software
Foundation.

  10. If you wish to incorporate parts of the Program into other free
programs whose distribution conditions are different, write to the author
to ask for permission.  For software which is copyrighted by the Free
Software Foundation, write to the Free Software Foundation; we sometimes
make exceptions for this.  Our decision will be guided by the two goals
of preserving the free status of all derivatives of our free software and
of promoting the sharing and reuse of software generally.

			    NO WARRANTY

  11. BECAUSE THE PROGRAM IS LICENSED FREE OF CHARGE, THERE IS NO WARRANTY
FOR THE PROGRAM, TO THE EXTENT PERMITTED BY APPLICABLE LAW.  EXCEPT WHEN
OTHERWISE STATED IN WRITING THE COPYRIGHT HOLDERS AND/OR OTHER PARTIES
PROVIDE THE PROGRAM "AS IS" WITHOUT WARRANTY OF ANY KIND, EITHER EXPRESSED
OR IMPLIED, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED WARRANTIES OF
MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE.  THE ENTIRE RISK AS
TO THE QUALITY AND PERFORMANCE OF THE PROGRAM IS WITH YOU.  SHOULD THE
PROGRAM PROVE DEFECTIVE, YOU ASSUME THE COST OF ALL NECESSARY SERVICING,
REPAIR OR CORRECTION.

  12. IN NO EVENT UNLESS REQUIRED BY APPLICABLE LAW OR AGREED TO IN WRITING
WILL ANY COPYRIGHT HOLDER, OR ANY OTHER PARTY WHO MAY MODIFY AND/OR
REDISTRIBUTE THE PROGRAM AS PERMITTED ABOVE, BE LIABLE TO YOU FOR DAMAGES,
INCLUDING ANY GENERAL, SPECIAL, INCIDENTAL OR CONSEQUENTIAL DAMAGES ARISING
OUT OF THE USE OR INABILITY TO USE THE PROGRAM (INCLUDING BUT NOT LIMITED
TO LOSS OF DATA OR DATA BEING RENDERED INACCURATE OR LOSSES SUSTAINED BY
YOU OR THIRD PARTIES OR A FAILURE OF THE PROGRAM TO OPERATE WITH ANY OTHER
PROGRAMS), EVEN IF SUCH HOLDER OR OTHER PARTY HAS BEEN ADVISED OF THE
POSSIBILITY OF SUCH DAMAGES.

		     END OF TERMS AND CONDITIONS

	    How to Apply These Terms to Your New Programs

  If you develop a new program, and you want it to be of the greatest
possible use to the public, the best way to achieve this is to make it
free software which everyone can redistribute and change under these terms.

  To do so, attach the following notices to the program.  It is safest
to attach them to the start of each source file to most effectively
convey the exclusion of warranty; and each file should have at least
the "copyright" line and a pointer to where the full notice is found.

    <one line to give the program's name and a brief idea of what it does.>
    Copyright (C) <year>  <name of author>

    This program is free software; you can redistribute it and/or modify
    it under the terms of the GNU General Public License as published by
    the Free Software Foundation; either version 2 of the License, or
    (at your option) any later version.

    This program is distributed in the hope that it will be useful,
    but WITHOUT ANY WARRANTY; without even the implied warranty of
    MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
    GNU General Public License for more details.

    You should have received a copy of the GNU General Public License along
    with this program; if not, write to the Free Software Foundation, Inc.,
    51 Franklin Street, Fifth Floor, Boston, MA 02110-1301 USA.

Also add information on how to contact you by electronic and paper mail.

If the program is interactive, make it output a short notice like this
when it starts in an interactive mode:

    Gnomovision version 69, Copyright (C) year name of author
    Gnomovision comes with ABSOLUTELY NO WARRANTY; for details type `show w'.
    This is free software, and you are welcome to redistribute it
    under certain conditions; type `show c' for details.

The hypothetical commands `show w' and `show c' should show the appropriate
parts of the General Public License.  Of course, the commands you use may
be called something other than `show w' and `show c'; they could even be
mouse-clicks or menu items--whatever suits your program.

You should also get your employer (if you work as a programmer) or your
school, if any, to sign a "copyright disclaimer" for the program, if
necessary.  Here is a sample; alter the names:

  Yoyodyne, Inc., hereby disclaims all copyright interest in the program
  `Gnomovision' (which makes passes at compilers) written by James Hacker.

  <signature of Ty Coon>, 1 April 1989
  Ty Coon, President of Vice

This General Public License does not permit incorporating your program into
proprietary programs.  If your program is a subroutine library, you may
consider it more useful to permit linking proprietary applications with the
library.  If this is what you want to do, use the GNU Lesser General
Public License instead of this License.
```

#### `wasm/LICENSE_OPENJPEG`

```text
/*
 * The copyright in this software is being made available under the 2-clauses 
 * BSD License, included below. This software may be subject to other third 
 * party and contributor rights, including patent rights, and no such rights
 * are granted under this license.
 *
 * Copyright (c) 2002-2014, Universite catholique de Louvain (UCL), Belgium
 * Copyright (c) 2002-2014, Professor Benoit Macq
 * Copyright (c) 2003-2014, Antonin Descampe
 * Copyright (c) 2003-2009, Francois-Olivier Devaux
 * Copyright (c) 2005, Herve Drolon, FreeImage Team
 * Copyright (c) 2002-2003, Yannick Verschueren
 * Copyright (c) 2001-2003, David Janssens
 * Copyright (c) 2011-2012, Centre National d'Etudes Spatiales (CNES), France 
 * Copyright (c) 2012, CS Systemes d'Information, France
 *
 * All rights reserved.
 *
 * Redistribution and use in source and binary forms, with or without
 * modification, are permitted provided that the following conditions
 * are met:
 * 1. Redistributions of source code must retain the above copyright
 *    notice, this list of conditions and the following disclaimer.
 * 2. Redistributions in binary form must reproduce the above copyright
 *    notice, this list of conditions and the following disclaimer in the
 *    documentation and/or other materials provided with the distribution.
 *
 * THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS `AS IS'
 * AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE
 * IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE
 * ARE DISCLAIMED.  IN NO EVENT SHALL THE COPYRIGHT OWNER OR CONTRIBUTORS BE
 * LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR
 * CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF
 * SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS
 * INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN
 * CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE)
 * ARISING IN ANY WAY OUT OF THE USE OF THIS SOFTWARE, EVEN IF ADVISED OF THE
 * POSSIBILITY OF SUCH DAMAGE.
 */
```

#### `wasm/LICENSE_PDFJS_OPENJPEG`

```text
Copyright (c) 2024, Mozilla Foundation

Redistribution and use in source and binary forms, with or without
modification, are permitted provided that the following conditions are met:

1. Redistributions of source code must retain the above copyright notice, this
   list of conditions and the following disclaimer.

2. Redistributions in binary form must reproduce the above copyright notice,
   this list of conditions and the following disclaimer in the documentation
   and/or other materials provided with the distribution.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS"
AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE
IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE
FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL
DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR
SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER
CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY,
OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
```

#### `wasm/LICENSE_QCMS`

```text
qcms
Copyright (C) 2009-2024 Mozilla Corporation
Copyright (C) 1998-2007 Marti Maria

Permission is hereby granted, free of charge, to any person obtaining 
a copy of this software and associated documentation files (the "Software"), 
to deal in the Software without restriction, including without limitation 
the rights to use, copy, modify, merge, publish, distribute, sublicense, 
and/or sell copies of the Software, and to permit persons to whom the Software 
is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in 
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, 
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO 
THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND 
NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE 
LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION 
OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION 
WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
```

#### `wasm/LICENSE_PDFJS_QCMS`

```text
MIT License

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

#### `wasm/LICENSE_PDFJS_JBIG2`

```text
Copyright 2026 Mozilla Foundation

Licensed under the Apache License, Version 2.0 (the "License");
you may not use this file except in compliance with the License.
You may obtain a copy of the License at

http://www.apache.org/licenses/LICENSE-2.0

Unless required by applicable law or agreed to in writing, software
distributed under the License is distributed on an "AS IS" BASIS,
WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
See the License for the specific language governing permissions and
limitations under the License.
```

#### `wasm/LICENSE_JBIG2` (BSD-3 PDFium, puis texte Apache-2.0 identique à celui donné plus haut)

```text
// Copyright 2014 The PDFium Authors
//
// Redistribution and use in source and binary forms, with or without
// modification, are permitted provided that the following conditions are
// met:
//
//    * Redistributions of source code must retain the above copyright
// notice, this list of conditions and the following disclaimer.
//    * Redistributions in binary form must reproduce the above
// copyright notice, this list of conditions and the following disclaimer
// in the documentation and/or other materials provided with the
// distribution.
//    * Neither the name of Google Inc. nor the names of its
// contributors may be used to endorse or promote products derived from
// this software without specific prior written permission.
//
// THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS
// "AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT
// LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR
// A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT
// OWNER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL,
// SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT
// LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE,
// DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY
// THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT
// (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
// OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
```

## Ajouté pour la 0.1.2 : lecture du texte des images (OI77)

Repris de `THIRD_PARTY_NOTICES.md` le 2026-12-04 : seuls composants tiers livrés ajoutés depuis la 0.1.1 (différence de `pnpm-lock.yaml` entre `a83be6a2` et `2d18273e` ; `Cargo.lock` inchangés).

`tesseract.js` est chargé par import dynamique au premier clic sur « Reconnaître le texte »
(`apps/web/src/reconnaissance/lire.ts`), jamais au démarrage. Son Worker, son cœur et les données de langue sont copiés
sous `dist/reconnaissance/` (plugin `reconnaissanceAssets` de `apps/web/vite.config.ts`) ; rien n'est téléchargé à
l'exécution. Le `postinstall` de `tesseract.js` (`opencollective-postinstall`, simple message) n'est pas exécuté
(`allowBuilds` de `pnpm-workspace.yaml`).

| paquet | version | licence | dépôt |
|---|---|---|---|
| tesseract.js | 7.0.0 | Apache-2.0 | https://github.com/naptha/tesseract.js |
| tesseract.js-core | 7.0.0 | Apache-2.0 | https://github.com/naptha/tesseract.js-core |
| bmp-js | 0.1.0 | MIT | https://github.com/shaozilee/bmp-js |
| idb-keyval | 6.3.0 | Apache-2.0 | https://github.com/jakearchibald/idb-keyval |
| is-url | 1.2.4 | MIT | https://github.com/segmentio/is-url |
| node-fetch | 2.7.0 | MIT | https://github.com/node-fetch/node-fetch |
| whatwg-url, tr46, webidl-conversions | 5.0.0, 0.0.3, 3.0.1 | MIT, MIT, BSD-2-Clause | https://github.com/jsdom/whatwg-url |
| opencollective-postinstall | 2.0.3 | MIT | https://github.com/opencollective/opencollective-postinstall |
| regenerator-runtime | 0.13.11 | MIT | https://github.com/facebook/regenerator |
| wasm-feature-detect | 1.10.1 | Apache-2.0 | https://github.com/GoogleChromeLabs/wasm-feature-detect |
| zlibjs | 0.3.1 | MIT | https://github.com/imaya/zlib.js |

`dist/reconnaissance/worker.min.js` embarque, sous leurs licences : `buffer` (MIT, Feross Aboukhadijeh), `ieee754`
(BSD-3-Clause, Feross Aboukhadijeh), `regenerator-runtime` (MIT, Facebook) et `zlib.js` (MIT, imaya) ; son fichier
`worker.min.js.LICENSE.txt` n'est pas copié, ces mentions le remplacent.

Le cœur `tesseract.js-core` (Wasm, Apache-2.0) est compilé avec Tesseract (Apache-2.0) et des bibliothèques d'image que
son paquet npm ne déclare pas. Relevé par `strings` sur `tesseract-core-simd-lstm.wasm` et `tesseract-core-lstm.wasm`
(version 7.0.0) : Leptonica (messages « written by leptonica »), libjpeg (messages « Corrupt JPEG data », « Wrong JPEG
library version »), libtiff (« TIFFReadDirectory », « LIBTIFF_STRILE_ARRAY_MAX_RESIZE_COUNT »), libwebp (« Invalid WebP
file »), libpng 1.6.38 (chaîne de version « 1.6.38.git », messages « png_ ») et zlib 1.2.12 (chaîne de version « 1.2.12 »,
messages « incorrect header check », « invalid stored block lengths »). giflib n'y est pas : seuls les messages
de Leptonica pour les GIF figurent dans le module, aucun message propre à giflib (« Data is not in GIF format » et
semblables). Licences de ces bibliothèques, connues de leurs dépôts amont : Leptonica (BSD-2-Clause), libjpeg (licence
IJG), libtiff (licence libtiff, de type BSD), libwebp (BSD-3-Clause), libpng (libpng/PNG Reference Library License v2) et
zlib (licence zlib). Aucune GPL, LGPL ni AGPL.

Données de langue (`apps/web/reconnaissance-langues/`, jeu `tessdata_fast`, `fra` et `eng`) : Apache-2.0, texte dans
`apps/web/reconnaissance-langues/LICENSE`, origine et empreintes dans `SOURCE.md`.

## Ajouté pour la 0.1.3 : retirer le fond d'une photo (OJ83)

Le Worker du détourage (`apps/web/src/detourage/detourage-worker.ts`) est créé au premier « Retirer le fond », jamais au
démarrage ; il charge alors le moteur `onnxruntime-web` et le fichier `u2netp.onnx`, tous deux livrés avec l'application
(émis par vite à côté du Worker : `dist/assets/ort-wasm-simd-threaded-*.wasm`, `dist/assets/u2netp-*.onnx`). Rien n'est
téléchargé à l'exécution.

| paquet | version | licence | dépôt | livré ? |
|---|---|---|---|---|
| onnxruntime-web | 1.31.1 | MIT | https://github.com/Microsoft/onnxruntime | oui (`ort.wasm.bundle.min.mjs` et `ort-wasm-simd-threaded.wasm`) |
| onnxruntime-common | 1.31.1 | MIT | https://github.com/Microsoft/onnxruntime | oui (inclus dans le précédent) |
| flatbuffers | 25.9.23 | Apache-2.0 | https://github.com/google/flatbuffers | non (dépendance déclarée, absente du code livré) |
| guid-typescript | 1.0.9 | ISC | https://github.com/NicolasDeveloper/guid-typescript | non |
| long | 5.3.2 | Apache-2.0 | https://github.com/dcodeIO/long.js | non |
| platform | 1.3.6 | MIT | https://github.com/bestiejs/platform.js | non |
| protobufjs (et `@protobufjs/*`) | 7.6.6 | BSD-3-Clause | https://github.com/protobufjs/protobuf.js | non ; son `postinstall` n'est pas exécuté (`allowBuilds` de `pnpm-workspace.yaml`) |

Texte de la licence MIT d'onnxruntime : « Copyright (c) Microsoft Corporation. » suivi du texte MIT standard (le paquet
npm ne porte pas de fichier `LICENSE` ; licence déclarée dans son `package.json`). Le moteur WASM est compilé avec des
bibliothèques que le paquet ne déclare pas. Relevé par `strings` sur `ort-wasm-simd-threaded.wasm` (1.31.1) : Protocol
Buffers (`google/protobuf`, BSD-3-Clause), Abseil (`absl`, Apache-2.0), Eigen (MPL-2.0), FlatBuffers (Apache-2.0), ONNX
(`onnx/`, Apache-2.0), nlohmann/json (MIT), SafeInt (MIT), RE2 (BSD-3-Clause), XNNPACK (BSD-3-Clause). Eigen (MPL-2.0)
est livré sous forme compilée ; sa source est disponible à https://gitlab.com/libeigen/eigen (MPL-2.0, § 3.2). Aucune chaîne
« GPL » ni « GNU ». Le fichier d'avis du dépôt amont (`ThirdPartyNotices.txt`) n'a pas pu être relu le 2026-12-07 : le
dépôt `github.com/Microsoft/onnxruntime` répondait 404 ce jour-là ; à relire.

**`u2netp.onnx`** (`apps/web/detourage-modele/`, origine et empreinte dans `SOURCE.md`) : poids de U²-Net (version
petite), Xuebin Qin et al., convertis en ONNX par `rembg` (Daniel Gatis, code MIT). Code du réseau sous Apache-2.0
(https://github.com/xuebinqin/U-2-Net). **Réserve, acceptée par Jérôme le 2026-12-07** (« Le détourage d'une photo (PR
168, en brouillon) : on le construit », en réponse à la recommandation « `u2netp`, réserve de licence moyenne ») : les
poids n'ont pas de licence écrite propre (publiés par l'auteur hors de son dépôt Apache-2.0) ; leurs images
d'entraînement (DUTS) viennent d'ImageNet, dont les conditions visent « non-commercial research and educational
purposes ». Aucune clause écrite n'interdit leur usage dans un produit ; ce n'est pas une certitude juridique. Étude et
sources : `docs/etudes/oi89-detourage-automatique.md` (§ 1).

Repris de `THIRD_PARTY_NOTICES.md` le 2026-12-07 (différence de `pnpm-lock.yaml` entre `v0.1.2` et `0c0686a1` : seul `onnxruntime-web` entre, avec ses dépendances).

### Autres changements depuis la 0.1.2

- Lecture des classeurs Excel (module Rust des formats, PR 205) : `calamine` passe de 0.38.0 à 0.39.0 (MIT, Copyright (c) 2016 Johann Tuffe). Il tire `cfb` 0.16.0 (MIT, Copyright (c) 2017 Matthew D. Steele), `uuid` 1.29.3 (Apache-2.0 OR MIT, même copyright que `uuid` 1.29.2 plus haut), `fnv` 1.0.7 et `web-time` 1.1.0 (déjà listés plus haut sous leurs licences). La ligne `calamine 0.38.0` du tableau principal n'est plus celle du module des formats ; `cfb` 0.14.0 reste livré avec la coque.
- Icônes Lucide (ISC), recopiées telles quelles (voir `THIRD_PARTY_NOTICES.md`) : `shapes`, `sticky-note`, `camera`, `video`, `mic`, `mic-off`, `brush`, `square-x`.

## Ajouté pour la 0.1.4 (OS87)

Comparaison de `cargo tree --locked -e normal` entre `v0.1.3` et la 0.1.4 : coque (`--target x86_64-pc-windows-msvc`) et les deux modules Wasm (`--target wasm32-unknown-unknown`). `pnpm-lock.yaml` et les polices n'ont pas changé.

| crate | version | licence SPDX | titulaire | changement |
|---|---|---|---|---|
| tauri-plugin-single-instance | 2.5.5 | Apache-2.0 OR MIT | Copyright (c) 2017 - Present The Tauri Programme in the Commons Conservancy | entre (coque) |
| constant_time_eq | 0.6.2 | CC0-1.0 OR MIT-0 OR Apache-2.0 | voir `LICENSE-MIT0` du dépôt https://codeberg.org/cesarb/constant_time_eq | entre (coque) |
| zeroize | 1.9.2 | Apache-2.0 OR MIT | Copyright (c) 2018-2026 The RustCrypto Project Developers | entre (coque) |
| mio | 1.2.5 | MIT | Copyright (c) 2014 Carl Lerche and other MIO contributors | déjà listé, désormais aussi par dépendance normale |
| socket2 | 0.6.5 | MIT OR Apache-2.0 | Copyright (c) 2014 Alex Crichton | idem |
| tracing-attributes | 0.1.31 | MIT | Copyright (c) 2019 Tokio Contributors | idem |
| zip | 9.6.0 | MIT | Copyright (c) 2014 Mathijs van de Nes | entre dans la coque (déjà livré dans le Wasm) |
| typed-path | 0.13.0 | MIT OR Apache-2.0 | voir le tableau des titulaires | idem |
| zeroize_derive | 1.5.0 | Apache-2.0 OR MIT | voir le tableau des titulaires | idem |
| zlib-rs | 0.6.8 | Zlib | voir le tableau des titulaires | déjà listé, désormais aussi par dépendance normale |
| serde_json | 1.0.157 | MIT OR Apache-2.0 | inchangé | remplace 1.0.154 |
| yrs | 0.28.2 | MIT | Copyright (c) 2020 Bartosz Sypytkowski et Kevin Jahns | remplace 0.28.1 ; **copie modifiée** `vendor/yrs` (différences : `vendor/yrs/ROOMBOARD.md`) |

`http-range` 0.1.6 sort de l'installeur. Aucune licence nouvelle : pour les crates à choix, les textes MIT, Apache-2.0 et CC0-1.0 sont déjà reproduits plus haut. Les totaux de crates en tête des tableaux datent du relevé du 2026-11-30.

Icônes Lucide (ISC), recopiées telles quelles (voir `THIRD_PARTY_NOTICES.md`) : `chart-spline`, `chart-column-big`.

## Ajouté pour la 0.1.5 (OU59)

Aucune dépendance livrée n'a changé entre `v0.1.4` et la 0.1.5 : `git diff v0.1.4` est vide sur les deux `Cargo.lock` (hors numéro de version de la coque), sur `pnpm-lock.yaml`, sur `vendor/` et sur les polices.

Icônes Lucide (ISC), recopiées telles quelles (voir `THIRD_PARTY_NOTICES.md`) : `arrow-right`, `highlighter`, `pointer`.

## Ajouté pour la 0.1.6 (OV19)

Aucune dépendance livrée n'a changé entre `v0.1.5` et la 0.1.6 : `git diff v0.1.5` est vide sur les deux `Cargo.lock` (hors numéro de version), sur `pnpm-lock.yaml` et sur les polices. `vendor/yrs/Cargo.lock`, que Cargo ne lisait pas, est retiré.

Images et dessins ajoutés à l'installeur (détail et sources : `THIRD_PARTY_NOTICES.md`). La licence du projet ne s'étend pas à eux.

| Élément | Titulaire | Conditions |
|---|---|---|
| Billets en euros, fichiers `eur-{5,10,20,50,100}.jpg` | © Banque centrale européenne | réemploi permis en citant la source, décision BCE/2013/10 : 72 dpi au plus, « specimen » visible |
| Dessin des pièces en euros (face commune, redessiné) | © Union européenne (Commission européenne) | reproduction sans relief permise si elle ne nuit pas à l'image de l'euro |
| Billets en livres, fichiers `gbp-{5,10,20,50}.jpg` | © Bank of England | CC BY-NC-ND 2.0 : **usage commercial interdit**, aucune modification |

Billets en livres : licence https://creativecommons.org/licenses/by-nc-nd/2.0/, source https://www.flickr.com/photos/bankofengland/albums/72157662787666013.

Icônes Lucide (ISC), recopiées telles quelles (voir `THIRD_PARTY_NOTICES.md`) : `hard-drive-download`, `hard-drive-upload`.
