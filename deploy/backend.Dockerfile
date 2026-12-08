FROM maven:3.9-eclipse-temurin-17 AS build
WORKDIR /src
COPY backend/pom.xml .
RUN mvn -q -B dependency:go-offline
COPY backend/src src
RUN mvn -q -B -DskipTests package

FROM eclipse-temurin:17-jre
WORKDIR /app
COPY --from=build /src/target/monsoon-shield.jar .
COPY data /data
RUN useradd -r app && mkdir var && chown app var
USER app
ENV MONSOON_DATA_DIR=/data
CMD ["java", "-Xmx512m", "-jar", "monsoon-shield.jar"]
