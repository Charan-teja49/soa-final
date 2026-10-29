FROM maven:3.9.11-eclipse-temurin-21 AS build
WORKDIR /source
COPY . .
RUN mvn -B -DskipTests package
FROM eclipse-temurin:21-jre
ARG SERVICE
WORKDIR /app
COPY --from=build /source/${SERVICE}/target/${SERVICE}-1.0.0.jar /app/app.jar
USER 10001
ENTRYPOINT ["java","-jar","/app/app.jar"]
