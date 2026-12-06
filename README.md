# Welcome to your Lovable project

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Open your project in the [Lovable editor](https://lovable.dev) and keep building.

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: connect the project to GitHub and every change made in Lovable is committed straight to your repository.
- **Full ownership**: this code is yours. Push to your repository and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```

## Hosting on your own VPS (Ubuntu / Debian)

Point your domain's A record at the server, clone this repository there, then run:

```sh
bash setup.sh    # installs everything, asks for domain, emails and MongoDB address, starts the site
bash ssl.sh      # turns on HTTPS (free Let's Encrypt certificate, renews itself)
bash update.sh   # later: fetches the latest code, rebuilds and restarts
```

- To change the domain, SSL email, admin email or MongoDB address, run `bash setup.sh` again. It shows the saved values; press Enter to keep one or type a new one. Run `bash ssl.sh` again after changing the domain.
- The admin email is the address whose newly created account becomes admin.
- Settings are stored on the server in `/etc/bazarshare/` (not in the repository).
- In MongoDB Atlas, add the server's IP address under Network Access, or the site cannot reach the database.

## Built with

- TanStack Start
- TypeScript
- React
- Tailwind CSS
