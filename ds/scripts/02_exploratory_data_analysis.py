import os
import pandas as pd
import matplotlib.pyplot as plt
import seaborn as sns

sns.set_theme(style="whitegrid", palette="muted")
VIS_DIR = "ds/visualizations"
os.makedirs(VIS_DIR, exist_ok=True)


def main():
    df_inv = pd.read_csv("ds/data/dataset_inventaris_clean.csv")
    df_q = pd.read_csv("ds/data/dataset_intent_clean.csv")

    merek_counts = df_inv["merek"].value_counts()
    merek_pct = (merek_counts / len(df_inv) * 100).round(2)
    ram_counts = df_inv["ram_gb"].value_counts().sort_index()
    status_counts = df_inv["status"].value_counts()
    intent_counts = df_q["intent_utama"].value_counts()

    # 1. Distribusi Merek
    fig, ax = plt.subplots(figsize=(7, 4.5))
    bars = ax.bar(merek_counts.index, merek_counts.values, color=["#2b5c8f", "#4a89dc", "#8cc152"], width=0.55)
    ax.set_title("Distribusi Merek Inventaris Banda Laptop Second (n = 137)", fontsize=12, fontweight="bold")
    ax.set_xlabel("Merek Laptop")
    ax.set_ylabel("Jumlah Unit")
    ax.set_ylim(0, max(merek_counts.values) * 1.18)
    for bar, pct in zip(bars, merek_pct.values):
        h = bar.get_height()
        ax.text(bar.get_x() + bar.get_width() / 2, h + 2, f"{h} unit\n({pct}%)", ha="center", va="bottom", fontsize=10, fontweight="bold")
    fig.savefig(os.path.join(VIS_DIR, "eda_1_distribusi_merek.png"), dpi=140, bbox_inches="tight")
    plt.close(fig)

    # 2. Distribusi RAM & Harga
    fig, axes = plt.subplots(1, 2, figsize=(12, 4.5))
    ram_labels = [f"{r} GB" for r in ram_counts.index]
    b_ram = axes[0].bar(ram_labels, ram_counts.values, color="#3b7a57", width=0.55)
    axes[0].set_title("Distribusi Kapasitas RAM (GB)", fontsize=11, fontweight="bold")
    axes[0].set_xlabel("Kapasitas RAM")
    axes[0].set_ylabel("Jumlah Unit")
    axes[0].set_ylim(0, max(ram_counts.values) * 1.18)
    for bar in b_ram:
        h = bar.get_height()
        axes[0].text(bar.get_x() + bar.get_width() / 2, h + 2, f"{h}", ha="center", va="bottom", fontsize=10, fontweight="bold")

    df_inv["harga_juta"] = df_inv["harga_jual"] / 1_000_000
    sns.boxplot(data=df_inv, x="merek", y="harga_juta", ax=axes[1], palette=["#4a89dc", "#2b5c8f", "#8cc152"], width=0.45)
    axes[1].set_title("Sebaran Harga Jual per Merek (Juta Rupiah)", fontsize=11, fontweight="bold")
    axes[1].set_xlabel("Merek Laptop")
    axes[1].set_ylabel("Harga Jual (Juta Rp)")
    plt.tight_layout()
    fig.savefig(os.path.join(VIS_DIR, "eda_2_distribusi_ram_harga.png"), dpi=140, bbox_inches="tight")
    plt.close(fig)

    # 3. Proporsi Status Stok
    fig, ax = plt.subplots(figsize=(6.5, 4.5))
    ax.pie(
        [status_counts["sold"], status_counts["ready"]],
        labels=[f"Sold ({status_counts['sold']} unit)", f"Ready ({status_counts['ready']} unit)"],
        autopct="%1.1f%%", startangle=140, colors=["#b0bec5", "#2e7d32"],
        explode=(0, 0.08), textprops={"fontsize": 10, "fontweight": "bold"}
    )
    ax.set_title("Proporsi Status Ketersediaan Inventaris (n = 137)", fontsize=12, fontweight="bold")
    fig.savefig(os.path.join(VIS_DIR, "eda_3_status_stok.png"), dpi=140, bbox_inches="tight")
    plt.close(fig)

    # 4. Distribusi 10 Intent Utama
    fig, ax = plt.subplots(figsize=(9.5, 5))
    sns.barplot(x=intent_counts.values, y=intent_counts.index, ax=ax, palette="Blues_r")
    ax.set_title("Distribusi 10 Kategori Intent Utama Setelah Pembersihan (n = 3.784)", fontsize=12, fontweight="bold")
    ax.set_xlabel("Jumlah Pertanyaan")
    ax.set_ylabel("Intent Utama")
    ax.set_xlim(0, max(intent_counts.values) * 1.14)
    for i, v in enumerate(intent_counts.values):
        ax.text(v + 8, i, f"{v}", va="center", fontsize=9.5, fontweight="bold")
    fig.savefig(os.path.join(VIS_DIR, "eda_4_distribusi_intent.png"), dpi=140, bbox_inches="tight")
    plt.close(fig)

    print("EDA selesai. Grafik tersimpan di:", VIS_DIR)


if __name__ == "__main__":
    main()
