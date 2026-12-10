# A. O. Smith

A. O. Smith WLAN-Warmwasserbereiter: Zieltemperatur, Modus, Warmwasser, Urlaub. Die Integration nutzt die **Cloud** von A. O. Smith (kein lokaler Zugriff), wie die Home-Assistant-Integration, die sie nachbildet.

## Installation

1. Öffnen Sie in Gladys **Integrationen** und dann den Store der externen Integrationen.
2. Suchen Sie **A. O. Smith** und klicken Sie auf **Installieren**.
3. Warten Sie, bis der Container gestartet ist: Die Integration erscheint in der Liste.

## Konfiguration

Öffnen Sie den Tab **Konfiguration** und füllen Sie aus:

- **E-Mail** und **Passwort**: das Konto der A. O. Smith-App (die Geräte müssen dort bereits registriert sein).
- **Temperatureinheit**: Celsius oder Fahrenheit, wie in Gladys angezeigt.
- **Aktualisierungsintervall**: wie oft die Cloud gelesen wird (standardmäßig 300 s, mindestens eine Minute). Alle Geräte werden mit einem einzigen Aufruf gelesen.
- **Urlaubsdauer**: Tage, die ein Urlaubs- oder Gästemodus dauert, wenn keine Dauer angegeben ist (standardmäßig 14).

Speichern Sie und nutzen Sie dann **Verbindung testen**: Die Anzahl der gefundenen Warmwasserbereiter wird angezeigt.

## Nutzung

Jeder Warmwasserbereiter des Kontos erscheint im Tab Erkennung. Er bietet:

- **Zieltemperatur** (einstellbar);
- **Modus** (einstellbar): `0` elektrisch (Standard), `1` Wärmepumpe (Effizienz), `2` hybrid, `3` Urlaub, `4` Gäste. Ein Gerät akzeptiert nur die Modi, die es anbietet;
- **Verbleibendes Warmwasser** in Prozent (nur lesen).

Urlaub ist der Modus `3`, für die konfigurierte Anzahl Tage. Der Heizzustand wird von der Cloud nicht gemeldet.

## Szenen und Dashboards

Auslöser:

- **Modus geändert**: ein Gerät hat den Modus gewechselt (Filter nach Gerät und neuem Modus; Variablen `mode` und `previous_mode`). Eine Änderung aus Gladys löst ihn nicht aus.
- **Warmwasserbereiter offline**: ein Gerät hat die Verbindung zur Cloud verloren.

Aktionen:

- **Zieltemperatur einstellen**, **Modus ändern** (mit Dauer in Tagen für Urlaub und Gäste) und **Warmwasserbereiter aktualisieren**.

Widget **Warmwasserbereiter**: Temperatur, Warmwasser, Modus und Verbindung jedes Geräts sowie eine Schaltfläche zum Aktualisieren.

## Hilfe

Eine Frage oder ein Problem? Fragen Sie im [Gladys-Community-Forum](https://community.gladysassistant.com) oder öffnen Sie ein Issue im [GitHub-Repository](https://github.com/gboulvin/gladys-a-o-smith/issues).
