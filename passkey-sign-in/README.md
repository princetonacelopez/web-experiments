# Passkey sign-in

Make a passkey and sign in with it, then see exactly what a website checks.

- The Web Authentication API creates a pair of keys. The site keeps the public one, and the device keeps the private one.
- To sign in, the site sends random bytes and the device signs them. The signature is checked with WebCrypto.
- Start over also tells the password manager that the passkey no longer works, in browsers that support it.
- A real site must do these checks on its server, with a tested library.

## Input

| Input | What it does |
| --- | --- |
| Mouse | Click the buttons, then follow your device |
| Touch | The same, with a finger |
| Keyboard | Tab and Enter |
| Any | Use a fingerprint, face, PIN or security key |
| Screen reader | Ordinary form controls. Problems are read out. |
