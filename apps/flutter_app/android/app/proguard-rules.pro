# Keep RootEncoder classes referenced from the broadcast native bridge.
-keep class com.pedro.** { *; }
# Keep Flutter's platform channel entry points and embedding.
-keep class in.cricketmitra.app.** { *; }
-keep class io.flutter.** { *; }
-keep class io.flutter.plugins.** { *; }
# Keep Firebase & DataStore (shared_preferences) reflection/registrar classes.
-keep class com.google.firebase.** { *; }
-keep class androidx.datastore.** { *; }
# Keep api.video live stream JNI/plugin classes.
-keep class video.api.** { *; }
