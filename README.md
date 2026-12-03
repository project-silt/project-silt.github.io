# Silt website

The organization homepage introduces Silt and links to its handbook, litepaper and subnet migration guide. GitHub Pages serves the contents of `main` from the repository root. The site is static and uses no remote fonts, wallet connection, analytics or RPC endpoint.

- [Silt homepage](https://project-silt.github.io/)
- [Handbook](https://project-silt.github.io/docs/)
- [Chain, CLI and handbook source](https://github.com/project-silt/silt)
- [Wallet source](https://github.com/project-silt/wallet)

## Refresh the handbook

After reviewing a release in a local chain checkout, pass its full commit ID to the refresh script. The script reads the committed Git objects for `docs/site` and records the chain commit, Git tree and content digest in [handbook-source.json](handbook-source.json). A local edit to the previous snapshot must be reviewed before it can be replaced.

```sh
python3 scripts/refresh_docs.py ../silt REVIEWED_40_CHARACTER_COMMIT
git diff --stat
```

Run `python3 -m http.server 8000 --bind 127.0.0.1` from this repository and open the local homepage. Check the links and handbook search before publishing an update. The project website uses the Apache-2.0 license. The handbook includes the upstream component notices under [Licenses and notices](docs/notices.html).
