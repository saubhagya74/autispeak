# Android build image for AutiSpeak (Expo SDK 58 / React Native 0.88).
# Built in Azure Container Registry (az acr build). build-apk.sh layers the app
# source on top and runs it as a one-shot Azure Container Instance; the signed
# APK is pushed back to the registry as an OCI artifact with oras.
FROM eclipse-temurin:17-jdk-jammy

ENV ANDROID_HOME=/opt/android-sdk \
    NODE_VERSION=24.22.1 \
    GRADLE_OPTS="-Dorg.gradle.daemon=false -Dorg.gradle.jvmargs=-Xmx6g -Dorg.gradle.workers.max=4"
ENV PATH=/opt/node/bin:$ANDROID_HOME/cmdline-tools/latest/bin:$ANDROID_HOME/platform-tools:$PATH

RUN apt-get update && apt-get install -y --no-install-recommends curl unzip git xz-utils ca-certificates python3 \
 && rm -rf /var/lib/apt/lists/*

RUN mkdir -p /opt/node && curl -fsSL https://nodejs.org/dist/v${NODE_VERSION}/node-v${NODE_VERSION}-linux-x64.tar.xz \
 | tar -xJ -C /opt/node --strip-components=1 && node -v

RUN mkdir -p $ANDROID_HOME/cmdline-tools \
 && curl -fsSL -o /tmp/clt.zip https://dl.google.com/android/repository/commandlinetools-linux-13114758_latest.zip \
 && unzip -q /tmp/clt.zip -d $ANDROID_HOME/cmdline-tools && mv $ANDROID_HOME/cmdline-tools/cmdline-tools $ANDROID_HOME/cmdline-tools/latest \
 && rm /tmp/clt.zip \
 && yes | sdkmanager --licenses >/dev/null \
 && sdkmanager "platform-tools"

RUN curl -fsSL https://github.com/oras-project/oras/releases/download/v1.3.6/oras_1.3.6_linux_amd64.tar.gz | tar -xz -C /usr/local/bin oras && oras version | head -1

COPY build.sh /usr/local/bin/build-apk
RUN chmod +x /usr/local/bin/build-apk
WORKDIR /work
ENTRYPOINT ["/usr/local/bin/build-apk"]
