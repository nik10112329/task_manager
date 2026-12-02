allprojects {
    repositories {
        google()
        mavenCentral()
        // VK/RuStore moved off artifactory-external.vkpartner.ru (retired 2026-09/10).
        maven { url = uri("https://nexus-external.rustore.ru/repository/maven-rustore-exposed") }
        maven { url = uri("https://nexus-external.vkteam.ru/repository/vkid-sdk-android/") }
    }
}

val newBuildDir: Directory =
    rootProject.layout.buildDirectory
        .dir("../../build")
        .get()
rootProject.layout.buildDirectory.value(newBuildDir)

subprojects {
    val newSubprojectBuildDir: Directory = newBuildDir.dir(project.name)
    project.layout.buildDirectory.value(newSubprojectBuildDir)
}
subprojects {
    project.evaluationDependsOn(":app")
}

tasks.register<Delete>("clean") {
    delete(rootProject.layout.buildDirectory)
}
