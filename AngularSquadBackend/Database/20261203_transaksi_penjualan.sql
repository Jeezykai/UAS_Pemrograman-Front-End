ALTER TABLE `table_barang`
  ADD COLUMN `kategori_barang` varchar(100) NOT NULL DEFAULT 'Lainnya';

CREATE TABLE IF NOT EXISTS `table_transaksi_penjualan` (
  `id` int(10) UNSIGNED NOT NULL AUTO_INCREMENT,
  `tanggal` date NOT NULL,
  `subtotal` decimal(24,2) NOT NULL,
  `ppn` decimal(24,2) NOT NULL,
  `total` decimal(24,2) NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `table_detail_transaksi_penjualan` (
  `id` int(10) UNSIGNED NOT NULL AUTO_INCREMENT,
  `transaksi_penjualan_id` int(10) UNSIGNED NOT NULL,
  `barang_id` int(10) UNSIGNED NOT NULL,
  `kategori_barang` varchar(100) NOT NULL,
  `nama_barang` varchar(160) NOT NULL,
  `jumlah` int(10) UNSIGNED NOT NULL,
  `harga_satuan` decimal(12,2) NOT NULL,
  `subtotal` decimal(18,2) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `transaksi_penjualan_id` (`transaksi_penjualan_id`),
  KEY `barang_id` (`barang_id`),
  CONSTRAINT `fk_detail_transaksi_penjualan_transaksi`
    FOREIGN KEY (`transaksi_penjualan_id`) REFERENCES `table_transaksi_penjualan` (`id`)
    ON DELETE CASCADE,
  CONSTRAINT `fk_detail_transaksi_penjualan_barang`
    FOREIGN KEY (`barang_id`) REFERENCES `table_barang` (`id`)
    ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
