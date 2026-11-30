# prereq: first do `yarn build` to compile typescript & etc.

FROM node:20-alpine
WORKDIR /usr/src/app

# Install PM2 globally
# RUN yarn global add pm2

# Fet dependencies in for efficient docker layering
COPY dist/package.json dist/yarn.lock ./

# Clean yarn cache to reduce image size
RUN yarn install --frozen-lockfile --production && \
    yarn cache clean --force && \
    rm -rf /usr/local/share/.cache/yarn

# Show installed packages. Dev dependencies (the @types/*) are not installed with --production, so
# leave them out, or npm reports each one as "missing".
RUN npm list --omit=dev || true

# Copy over typescript payload
COPY dist ./

# Copy the PM2 ecosystem configuration
# COPY ecosystem.config.js ./

#ENV PORT=80
#EXPOSE 80/tcp
# EXPOSE 8090/tcp
# EXPOSE 8091/tcp
# EXPOSE 8092/tcp

# Use PM2 to run the application with the ecosystem config (was only for VM, not cloud run)
#CMD ["pm2-runtime", "ecosystem.config.js"]

CMD ["node", "backend/api/lib/serve.js"]