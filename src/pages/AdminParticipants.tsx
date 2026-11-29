import { useState } from "react";
import { Trophy, Users } from "lucide-react";
import Header from "../components/Header";
import Footer from "../components/Footer";
import ParticipantsTab from "../components/admin/ParticipantsTab";
import CompetitionsTab from "../components/admin/CompetitionsTab";

// Pendaftar kolektif tampil di tab Peserta (filter "Jenis"), bukan tab sendiri
type Tab = "participants" | "competitions";

const TABS: { key: Tab; label: string; Icon: typeof Users }[] = [
  { key: "participants", label: "Peserta", Icon: Users },
  { key: "competitions", label: "Lomba", Icon: Trophy },
];

export default function AdminParticipants() {
  const [tab, setTab] = useState<Tab>("participants");

  return (
    <div className="admin-page">
      <Header />

      <div className="container">
        {/* TAB NAV */}
        <div className="admin-tabs" role="tablist">
          {TABS.map(({ key, label, Icon }) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={tab === key}
              className={tab === key ? "active" : ""}
              onClick={() => setTab(key)}
            >
              <Icon size={16} />
              {label}
            </button>
          ))}
        </div>

        {/* TAB CONTENT */}
        {tab === "participants" && <ParticipantsTab />}
        {tab === "competitions" && <CompetitionsTab />}
      </div>

      <Footer />
    </div>
  );
}
