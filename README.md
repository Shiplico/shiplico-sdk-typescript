# Shiplico TypeScript library

[![CI](https://github.com/Shiplico/shiplico-typescript/actions/workflows/ci.yml/badge.svg)](https://github.com/Shiplico/shiplico-typescript/actions/workflows/ci.yml)
[![License](https://img.shields.io/github/license/Shiplico/shiplico-typescript)](LICENSE)

The Shiplico TypeScript library calls the API of Shiplico from a server written in TypeScript or JavaScript. It sends the orders of a shop, then reads their problems, their parcels and their tracking numbers. It also checks the signature of the webhooks.

The API cannot create a label: a person confirms each batch in Shiplico.

## Requirements

- Node.js 22 or later. The library has no dependency.
- A Shiplico plan that includes the API: Pro, Business or Scale.

The library does not run in a web page or in React Native, and it throws an error there. The key opens the whole shop, so it must stay on your server.

## Installation

The library is not on npm yet, so install it from GitHub:

```bash
npm install github:Shiplico/shiplico-typescript#v0.1.0
```
