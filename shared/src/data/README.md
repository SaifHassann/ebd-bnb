# Common password list

The 1,000 entries in `common-passwords.txt` come from Daniel Miessler and the SecLists contributors, xato.net top 1000 passwords. `commonPasswords.js` is the same data as an ES module for Node and Vite.

- Source: https://github.com/danielmiessler/SecLists/blob/c205c36a445bff37f8e58a9ec829105cd4975c58/Passwords/Common-Credentials/xato-net-10-million-passwords-1000.txt
- Pinned revision: `c205c36a445bff37f8e58a9ec829105cd4975c58`
- Retrieved: 2026-10-22
- SHA-256 of source bytes: `6a23e801cac67769788726912d187ae569a681dc1da57f8dac1bcadcf546f33e`
- License: MIT; included verbatim in `SecLists-LICENSE.txt`.
- Comparison is case-insensitive; the list is never fetched at runtime.

The validator additionally rejects `password123`, a common variant absent from this particular top-1000 dataset. The vendored list stays unchanged.
