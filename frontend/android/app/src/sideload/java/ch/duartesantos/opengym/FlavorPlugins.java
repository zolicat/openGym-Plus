package ch.duartesantos.opengym;


/** Wellness updates are signed and installed separately. */
final class FlavorPlugins {
    private FlavorPlugins() {}

    static void register(MainActivity activity) {
        activity.registerFlavorPlugin(WeeklyPlugin.class);
    }
}
