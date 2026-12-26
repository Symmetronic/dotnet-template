#!/bin/sh
set -e

install_npm_packages() {
  if [ -f "$1/package-lock.json" ]; then
    npm --prefix "$1" ci
  fi
}

restore_dotnet_packages() {
  if [ -f backend/App.slnx ]; then
    (cd backend && dotnet tool restore && dotnet restore --locked-mode)
  fi
}

sudo /usr/local/bin/init-firewall.sh
install_npm_packages .
install_npm_packages frontend
install_npm_packages tests
restore_dotnet_packages
npm run prepare
