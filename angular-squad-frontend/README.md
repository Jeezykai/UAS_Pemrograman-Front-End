# Angular Squad Frontend

Angular 21 frontend for the Angular Squad application. It includes the existing authenticated workspace and SignalR real-time notifications and live chat.

## Run the frontend

```powershell
npm install
npm start
```

Open `http://localhost:4200/`.

The Angular Squad backend must also be running for login, database-driven menus, notifications, and live chat.

## Run the backend

In a second terminal, from the Angular Squad directory:

```powershell
dotnet run --project .\AngularSquadBackend\AngularSquadBackend.csproj --launch-profile https
```

The backend uses Angular Squad's configured MySQL connection for chat history. Trust the ASP.NET Core HTTPS development certificate if the browser reports a certificate error. Its CORS policy allows `http://localhost:4200`; update the policy if the Angular dev server uses a different origin.

## Sales transactions database setup

For an existing Laragon database, run `..\AngularSquadBackend\Database\20261203_transaksi_penjualan.sql` once in phpMyAdmin before starting the backend. It adds the `kategori_barang` column to `table_barang` and creates the sales transaction tables. For a fresh database, use `..\AngularSquad.sql` instead.

The **Transaksi Penjualan** menu is below Live Chat. It uses products from `table_barang`, records item and price snapshots, calculates PPN at 2.5% on the API, and updates inventory in the same database transaction. To populate the cascading category/product choices, add products from the existing **Dropdown & Checkbox** page.

## Build and test

```powershell
npm run build
npm test -- --watch=false
```
